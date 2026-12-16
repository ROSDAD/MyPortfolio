import { App } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { PortfolioStack, type PortfolioConfig } from "../lib/portfolio-stack";

const config: PortfolioConfig = {
  domain: "example.com",
  hosting: true,
  customDomain: false,
  contactTo: "inbox@example.org",
  contactFrom: "noreply@example.com",
  budgetEmail: "inbox@example.org",
  monthlyBudgetUsd: 10,
  githubRepo: "owner/repo",
  githubEnvironment: "aws-production",
  turnstileSecretParam: "/portfolio/turnstile-secret",
  chatEnabled: true,
  chatModelId: "us.amazon.nova-2-lite-v1:0",
  chatMonthlyBudgetUsd: 5,
  chatPrices: { inputUsdPerMTok: 1, outputUsdPerMTok: 5, cacheWriteMultiplier: 0, cacheReadMultiplier: 0.25 },
};

function template(overrides: Partial<PortfolioConfig> = {}) {
  // Skip esbuild bundling: these tests are about the template, not the Lambda bundle.
  const app = new App({ context: { "aws:cdk:bundling-stacks": [] } });
  const stack = new PortfolioStack(app, "Test", { ...config, ...overrides }, { env: { account: "111111111111", region: "us-east-1" } });
  return Template.fromStack(stack);
}

describe("PortfolioStack", () => {
  const t = template();

  it("keeps the bucket private and TLS-only", () => {
    t.hasResourceProperties("AWS::S3::Bucket", {
      PublicAccessBlockConfiguration: { BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true },
    });
    t.hasResourceProperties("AWS::S3::BucketPolicy", {
      PolicyDocument: { Statement: Match.arrayWith([Match.objectLike({ Effect: "Deny", Condition: { Bool: { "aws:SecureTransport": "false" } } })]) },
    });
  });

  it("trusts only this repo's protected environment for deploys", () => {
    t.hasResourceProperties("AWS::IAM::Role", {
      AssumeRolePolicyDocument: {
        Statement: [
          Match.objectLike({
            Action: "sts:AssumeRoleWithWebIdentity",
            Condition: {
              StringEquals: {
                "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
                "token.actions.githubusercontent.com:sub": "repo:owner/repo:environment:aws-production",
              },
            },
          }),
        ],
      },
    });
  });

  it("fills every placeholder in the CloudFront function", () => {
    const fns = t.findResources("AWS::CloudFront::Function");
    const code = JSON.stringify(Object.values(fns)[0].Properties.FunctionCode);
    for (const p of ["__KVS_ID__", "__APEX__", "__WWW__"]) expect(code).not.toContain(p);
    expect(code).toContain("www.example.com");
  });

  it("has no custom domain or certificate until asked", () => {
    t.resourceCountIs("AWS::CertificateManager::Certificate", 0);
    const withDomain = template({ customDomain: true });
    withDomain.resourceCountIs("AWS::CertificateManager::Certificate", 1);
    withDomain.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({ Aliases: ["www.example.com", "example.com"] }),
    });
  });

  it("deploys only the contact backend while hosting is off", () => {
    const backendOnly = template({ hosting: false });
    backendOnly.resourceCountIs("AWS::CloudFront::Distribution", 0);
    backendOnly.resourceCountIs("AWS::S3::Bucket", 0);
    backendOnly.resourceCountIs("AWS::ApiGatewayV2::Api", 1);
    backendOnly.resourceCountIs("AWS::Budgets::Budget", 1);
    expect(() => template({ hosting: false, customDomain: true })).toThrow(/needs hosting/);
  });

  it("throttles the contact API and caps the budget", () => {
    t.hasResourceProperties("AWS::ApiGatewayV2::Stage", {
      DefaultRouteSettings: { ThrottlingRateLimit: 5, ThrottlingBurstLimit: 10 },
    });
    t.hasResourceProperties("AWS::Budgets::Budget", {
      Budget: Match.objectLike({ BudgetLimit: { Amount: 10, Unit: "USD" } }),
    });
  });

  it("lets Copilot invoke only its configured model", () => {
    const statement = Match.objectLike({
      Action: "bedrock:InvokeModel",
      Resource: Match.arrayWith([
        { "Fn::Join": ["", Match.arrayWith([Match.stringLikeRegexp(":inference-profile/us\\.amazon\\.nova-2-lite-v1:0$")])] },
        { "Fn::Join": ["", Match.arrayWith([Match.stringLikeRegexp(":bedrock:\\*::foundation-model/amazon\\.nova-2-lite-v1:0$")])] },
      ]),
    });
    t.hasResourceProperties("AWS::IAM::Policy", { PolicyDocument: { Statement: Match.arrayWith([statement]) } });
    const policies = JSON.stringify(t.findResources("AWS::IAM::Policy"));
    expect(policies).not.toContain('"bedrock:*"');
  });

  it("routes /chat to the Copilot Lambda and emails a daily digest", () => {
    t.hasResourceProperties("AWS::ApiGatewayV2::Route", { RouteKey: "POST /chat" });
    t.hasResourceProperties("AWS::ApiGatewayV2::Route", { RouteKey: "POST /contact" });
    t.hasResourceProperties("AWS::Lambda::Function", {
      Environment: { Variables: Match.objectLike({ CHAT_ENABLED: "true", MODEL_ID: "us.amazon.nova-2-lite-v1:0", MONTHLY_BUDGET_USD: "5", CACHE_WRITE_MULTIPLIER: "0", CACHE_READ_MULTIPLIER: "0.25" }) },
    });
    t.hasResourceProperties("AWS::Events::Rule", { ScheduleExpression: "cron(0 13 * * ? *)" });
    t.hasResourceProperties("AWS::Lambda::Function", {
      Environment: { Variables: Match.objectLike({ LOG_TABLE_NAME: Match.anyValue(), VISIT_TABLE_NAME: Match.anyValue(), DIGEST_TO: Match.anyValue() }) },
    });
    t.hasResourceProperties("AWS::DynamoDB::GlobalTable", {
      KeySchema: [
        { AttributeName: "day", KeyType: "HASH" },
        { AttributeName: "at", KeyType: "RANGE" },
      ],
      TimeToLiveSpecification: { AttributeName: "expiresAt", Enabled: true },
    });
  });

  it("counts site visits on /visit, from the live site only", () => {
    t.hasResourceProperties("AWS::ApiGatewayV2::Route", { RouteKey: "POST /visit" });
    t.hasResourceProperties("AWS::DynamoDB::GlobalTable", {
      KeySchema: [
        { AttributeName: "day", KeyType: "HASH" },
        { AttributeName: "visitor", KeyType: "RANGE" },
      ],
      TimeToLiveSpecification: { AttributeName: "expiresAt", Enabled: true },
    });
    const visitFns = t.findResources("AWS::Lambda::Function", {
      Properties: { Environment: { Variables: Match.objectLike({ VISIT_TABLE_NAME: Match.anyValue(), ALLOWED_ORIGINS: Match.anyValue() }) } },
    });
    const origins = Object.values(visitFns).map((r) => (r as { Properties: { Environment: { Variables: { ALLOWED_ORIGINS: unknown } } } }).Properties.Environment.Variables.ALLOWED_ORIGINS);
    expect(origins).toHaveLength(1);
    expect(JSON.stringify(origins[0])).toContain("https://www.");
    expect(JSON.stringify(origins[0])).not.toContain("localhost");
  });

  it("lets the Lambda read only its own secret", () => {
    t.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: "ssm:GetParameter",
            Resource: { "Fn::Join": ["", Match.arrayWith([Match.stringLikeRegexp(":parameter/portfolio/turnstile-secret$")])] },
          }),
        ]),
      },
    });
  });
});
