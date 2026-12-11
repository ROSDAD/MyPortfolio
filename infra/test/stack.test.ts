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
      DefaultRouteSettings: { ThrottlingRateLimit: 2, ThrottlingBurstLimit: 5 },
    });
    t.hasResourceProperties("AWS::Budgets::Budget", {
      Budget: Match.objectLike({ BudgetLimit: { Amount: 10, Unit: "USD" } }),
    });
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
