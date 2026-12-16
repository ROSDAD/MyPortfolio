import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CfnOutput,
  Duration,
  RemovalPolicy,
  Stack,
  type StackProps,
  aws_apigatewayv2 as apigw,
  aws_apigatewayv2_integrations as integrations,
  aws_budgets as budgets,
  aws_certificatemanager as acm,
  aws_cloudfront as cloudfront,
  aws_cloudfront_origins as origins,
  aws_dynamodb as dynamodb,
  aws_events as events,
  aws_events_targets as targets,
  aws_iam as iam,
  aws_lambda as lambda,
  aws_lambda_nodejs as nodejs,
  aws_logs as logs,
  aws_s3 as s3,
  aws_ses as ses,
} from "aws-cdk-lib";
import type { Construct } from "constructs";

export interface PortfolioConfig {
  /** Apex domain, e.g. roshandadlani.com. */
  domain: string;
  /** Create S3 + CloudFront hosting. Off until AWS clears the account for CloudFront; the contact API works either way. */
  hosting: boolean;
  /** Attach www + apex to CloudFront (needs `hosting`). Off for the first deploy (test on *.cloudfront.net). */
  customDomain: boolean;
  /** Where contact-form messages are delivered. */
  contactTo: string;
  /** Sender on the domain; needs the SES DKIM records in DNS. */
  contactFrom: string;
  /** Who gets the $5 / $10 budget alerts. */
  budgetEmail: string;
  monthlyBudgetUsd: number;
  /** owner/repo allowed to deploy via GitHub OIDC. */
  githubRepo: string;
  /** GitHub environment the deploy jobs run in; part of the OIDC trust. */
  githubEnvironment: string;
  /** SSM SecureString holding the Turnstile secret (created by hand, never in code). */
  turnstileSecretParam: string;
  /** Whether Copilot answers. Off until Bedrock model access is granted; the panel still opens. */
  chatEnabled: boolean;
  /** Bedrock model or inference profile id for Roshan's Assistant. */
  chatModelId: string;
  /** Copilot's own monthly spending cap; at the cap it replies with a "demo limit" message. */
  chatMonthlyBudgetUsd: number;
  /**
   * Model prices, used to count spend against the cap. Cache writes and reads are
   * multiples of the input price, and differ by model family.
   */
  chatPrices: { inputUsdPerMTok: number; outputUsdPerMTok: number; cacheWriteMultiplier: number; cacheReadMultiplier: number };
}

const here = import.meta.dirname;

export class PortfolioStack extends Stack {
  constructor(scope: Construct, id: string, cfg: PortfolioConfig, props?: StackProps) {
    super(scope, id, props);
    const www = `www.${cfg.domain}`;
    if (cfg.customDomain && !cfg.hosting) throw new Error("customDomain needs hosting=true");

    const site = cfg.hosting ? this.createSite(cfg, www) : undefined;

    const siteOrigins = [
      ...(site ? [`https://${site.distribution.distributionDomainName}`] : []),
      ...(cfg.customDomain ? [`https://${www}`, `https://${cfg.domain}`] : []),
      // The live GitHub Pages site serves www until the DNS switch.
      `https://${www}`,
      "http://localhost:3000",
    ].filter((o, i, all) => all.indexOf(o) === i);

    // ---- Contact form: HTTP API -> Lambda -> SES -------------------------
    const table = new dynamodb.TableV2(this, "RateLimits", {
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      timeToLiveAttribute: "expiresAt",
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const domainIdentity = new ses.EmailIdentity(this, "DomainIdentity", {
      identity: ses.Identity.domain(cfg.domain),
    });
    // SES sandbox: the recipient must be verified too. AWS emails a confirmation link.
    const recipientIdentity = new ses.EmailIdentity(this, "RecipientIdentity", {
      identity: ses.Identity.email(cfg.contactTo),
    });

    const contactFn = new nodejs.NodejsFunction(this, "ContactFn", {
      entry: join(here, "..", "lambda", "contact", "index.ts"),
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(10),
      logGroup: new logs.LogGroup(this, "ContactLogs", {
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        TABLE_NAME: table.tableName,
        CONTACT_TO: cfg.contactTo,
        CONTACT_FROM: cfg.contactFrom,
        TURNSTILE_SECRET_PARAM: cfg.turnstileSecretParam,
        ALLOWED_HOSTNAMES: [...(site ? [site.distribution.distributionDomainName] : []), www, cfg.domain, "localhost"].join(","),
        PER_IP_PER_HOUR: "3",
        PER_DAY: "50",
      },
      bundling: { minify: true, target: "node24", format: nodejs.OutputFormat.ESM },
    });
    table.grantReadWriteData(contactFn);
    domainIdentity.grantSendEmail(contactFn);
    recipientIdentity.grantSendEmail(contactFn);
    contactFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["ssm:GetParameter"],
        resources: [this.formatArn({ service: "ssm", resource: "parameter", resourceName: cfg.turnstileSecretParam.replace(/^\//, "") })],
      }),
    );

    const api = new apigw.HttpApi(this, "Api", {
      description: "Portfolio contact and Copilot API",
      corsPreflight: {
        allowOrigins: siteOrigins,
        allowMethods: [apigw.CorsHttpMethod.POST],
        allowHeaders: ["content-type"],
        maxAge: Duration.hours(1),
      },
      createDefaultStage: false,
    });
    api.addStage("PublicStage", {
      stageName: "$default",
      autoDeploy: true,
      // A hard ceiling in front of the Lambda, on top of its own per-IP limits.
      throttle: { rateLimit: 5, burstLimit: 10 },
    });
    api.addRoutes({
      path: "/contact",
      methods: [apigw.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration("ContactIntegration", contactFn),
    });

    // ---- Roshan's Assistant: HTTP API -> Lambda -> Bedrock --------------------
    // Exchanges are logged without names, emails or IPs for the daily digest,
    // and expire after 90 days.
    const chatLogs = new dynamodb.TableV2(this, "ChatLogs", {
      partitionKey: { name: "day", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "at", type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      timeToLiveAttribute: "expiresAt",
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const chatFn = new nodejs.NodejsFunction(this, "ChatFn", {
      entry: join(here, "..", "lambda", "chat", "index.ts"),
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      // API Gateway gives up at 30 s; the model normally answers in a few seconds.
      timeout: Duration.seconds(25),
      logGroup: new logs.LogGroup(this, "ChatFnLogs", {
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        CHAT_ENABLED: String(cfg.chatEnabled),
        TABLE_NAME: table.tableName,
        LOG_TABLE_NAME: chatLogs.tableName,
        MODEL_ID: cfg.chatModelId,
        PER_SESSION_PER_DAY: "20",
        PER_IP_PER_DAY: "60",
        MONTHLY_BUDGET_USD: String(cfg.chatMonthlyBudgetUsd),
        INPUT_USD_PER_MTOK: String(cfg.chatPrices.inputUsdPerMTok),
        OUTPUT_USD_PER_MTOK: String(cfg.chatPrices.outputUsdPerMTok),
        CACHE_WRITE_MULTIPLIER: String(cfg.chatPrices.cacheWriteMultiplier),
        CACHE_READ_MULTIPLIER: String(cfg.chatPrices.cacheReadMultiplier),
        LOG_RETENTION_DAYS: "90",
      },
      bundling: { minify: true, target: "node24", format: nodejs.OutputFormat.ESM },
    });
    table.grantReadWriteData(chatFn);
    chatLogs.grantWriteData(chatFn);
    chatFn.addToRolePolicy(
      new iam.PolicyStatement({ actions: ["bedrock:InvokeModel"], resources: this.bedrockResources(cfg.chatModelId) }),
    );
    api.addRoutes({
      path: "/chat",
      methods: [apigw.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration("ChatIntegration", chatFn),
    });

    // ---- Site visits: an anonymous count for the daily digest ---------------
    // One row per browser per Central day, keyed by the hashed browser id. The page
    // posts with navigator.sendBeacon (text/plain, so no CORS preflight); only the live
    // site's origins count, and crawlers and automated browsers are skipped.
    const siteVisits = new dynamodb.TableV2(this, "SiteVisits", {
      partitionKey: { name: "day", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "visitor", type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      timeToLiveAttribute: "expiresAt",
      removalPolicy: RemovalPolicy.DESTROY,
    });
    const visitFn = new nodejs.NodejsFunction(this, "VisitFn", {
      entry: join(here, "..", "lambda", "visit", "index.ts"),
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 128,
      timeout: Duration.seconds(5),
      logGroup: new logs.LogGroup(this, "VisitFnLogs", {
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        VISIT_TABLE_NAME: siteVisits.tableName,
        TABLE_NAME: table.tableName,
        ALLOWED_ORIGINS: siteOrigins.filter((o) => !o.startsWith("http://localhost")).join(","),
        PER_IP_PER_DAY: "200",
        LOG_RETENTION_DAYS: "90",
      },
      bundling: { minify: true, target: "node24", format: nodejs.OutputFormat.ESM },
    });
    siteVisits.grantWriteData(visitFn);
    table.grantReadWriteData(visitFn);
    api.addRoutes({
      path: "/visit",
      methods: [apigw.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration("VisitIntegration", visitFn),
    });

    // Daily digest of the previous day in Texas (America/Chicago), emailed at 13:00 UTC:
    // 7 AM Central in winter (CST), 8 AM in summer (CDT).
    const digestFn = new nodejs.NodejsFunction(this, "ChatDigestFn", {
      entry: join(here, "..", "lambda", "chat", "digest.ts"),
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(60),
      logGroup: new logs.LogGroup(this, "ChatDigestLogs", {
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        LOG_TABLE_NAME: chatLogs.tableName,
        VISIT_TABLE_NAME: siteVisits.tableName,
        DIGEST_TO: cfg.contactTo,
        DIGEST_FROM: cfg.contactFrom,
      },
      bundling: { minify: true, target: "node24", format: nodejs.OutputFormat.ESM },
    });
    chatLogs.grantReadData(digestFn);
    siteVisits.grantReadData(digestFn);
    domainIdentity.grantSendEmail(digestFn);
    recipientIdentity.grantSendEmail(digestFn);
    new events.Rule(this, "ChatDigestSchedule", {
      schedule: events.Schedule.cron({ minute: "0", hour: "13" }),
      targets: [new targets.LambdaFunction(digestFn)],
    });

    // ---- Cost guard -------------------------------------------------------
    const notify = (threshold: number, type: "ACTUAL" | "FORECASTED") => ({
      notification: { comparisonOperator: "GREATER_THAN", notificationType: type, threshold, thresholdType: "PERCENTAGE" },
      subscribers: [{ subscriptionType: "EMAIL", address: cfg.budgetEmail }],
    });
    new budgets.CfnBudget(this, "MonthlyBudget", {
      budget: {
        budgetName: "portfolio-monthly",
        budgetType: "COST",
        timeUnit: "MONTHLY",
        budgetLimit: { amount: cfg.monthlyBudgetUsd, unit: "USD" },
      },
      notificationsWithSubscribers: [notify(50, "ACTUAL"), notify(100, "ACTUAL"), notify(100, "FORECASTED")],
    });

    // ---- GitHub Actions deploy role (OIDC, no stored keys) ----------------
    const github = new iam.OpenIdConnectProvider(this, "GitHubOidc", {
      url: "https://token.actions.githubusercontent.com",
      clientIds: ["sts.amazonaws.com"],
    });
    const deployRole = new iam.Role(this, "GitHubDeployRole", {
      description: `GitHub Actions deploys for ${cfg.githubRepo}`,
      maxSessionDuration: Duration.hours(1),
      assumedBy: new iam.WebIdentityPrincipal(github.openIdConnectProviderArn, {
        StringEquals: {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          // Only jobs running in this repo's protected environment may assume it.
          "token.actions.githubusercontent.com:sub": `repo:${cfg.githubRepo}:environment:${cfg.githubEnvironment}`,
        },
      }),
    });
    if (site) {
      const { bucket, releases, distribution } = site;
      bucket.grantReadWrite(deployRole, "releases/*");
      bucket.grantPut(deployRole, "404.html");
      deployRole.addToPolicy(
        new iam.PolicyStatement({ actions: ["s3:ListBucket"], resources: [bucket.bucketArn] }),
      );
      deployRole.addToPolicy(
        new iam.PolicyStatement({ actions: ["s3:DeleteObject"], resources: [bucket.arnForObjects("releases/*")] }),
      );
      deployRole.addToPolicy(
        new iam.PolicyStatement({
          actions: ["cloudfront-keyvaluestore:DescribeKeyValueStore", "cloudfront-keyvaluestore:GetKey", "cloudfront-keyvaluestore:PutKey"],
          resources: [releases.keyValueStoreArn],
        }),
      );
      deployRole.addToPolicy(
        new iam.PolicyStatement({
          actions: ["cloudfront:CreateInvalidation"],
          resources: [this.formatArn({ service: "cloudfront", region: "", resource: "distribution", resourceName: distribution.distributionId })],
        }),
      );
    }
    deployRole.addToPolicy(
      new iam.PolicyStatement({ actions: ["cloudformation:DescribeStacks"], resources: [this.stackId] }),
    );
    // Infra changes deploy through the CDK bootstrap roles.
    deployRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ["sts:AssumeRole"],
        resources: [`arn:${this.partition}:iam::${this.account}:role/cdk-hnb659fds-*-${this.account}-${this.region}`],
      }),
    );

    // ---- Outputs the deploy workflow and the runbook read -----------------
    if (site) {
      new CfnOutput(this, "BucketName", { value: site.bucket.bucketName });
      new CfnOutput(this, "DistributionId", { value: site.distribution.distributionId });
      new CfnOutput(this, "DistributionDomain", { value: site.distribution.distributionDomainName });
      new CfnOutput(this, "ReleasesKvsArn", { value: site.releases.keyValueStoreArn });
    }
    new CfnOutput(this, "ContactApiUrl", { value: `${api.apiEndpoint}/contact` });
    new CfnOutput(this, "ChatApiUrl", { value: `${api.apiEndpoint}/chat` });
    new CfnOutput(this, "DeployRoleArn", { value: deployRole.roleArn });
    domainIdentity.dkimRecords.forEach((r, i) =>
      new CfnOutput(this, `DkimRecord${i + 1}`, { value: `CNAME ${r.name} -> ${r.value}` }),
    );
  }

  /**
   * IAM resources for calling a model. A cross-region inference profile (us., global., ...)
   * needs the profile ARN plus the underlying model in every region it may route to.
   */
  private bedrockResources(modelId: string): string[] {
    const geo = /^(us|eu|apac|jp|au|ca|us-gov|global)\.(.+)$/.exec(modelId);
    if (!geo) return [`arn:${this.partition}:bedrock:${this.region}::foundation-model/${modelId}`];
    const baseModel = geo[2];
    return [
      `arn:${this.partition}:bedrock:${this.region}:${this.account}:inference-profile/${modelId}`,
      `arn:${this.partition}:bedrock:*::foundation-model/${baseModel}`,
      // Global profiles name the model without a region.
      `arn:${this.partition}:bedrock:::foundation-model/${baseModel}`,
    ];
  }

  /** S3 + CloudFront hosting. Skipped while `hosting` is off (account not yet cleared for CloudFront). */
  private createSite(cfg: PortfolioConfig, www: string) {
    // ---- Static site: private bucket, CloudFront in front ----------------
    const bucket = new s3.Bucket(this, "SiteBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      // One `cdk destroy` removes everything, per the plan's cost guard.
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const releases = new cloudfront.KeyValueStore(this, "Releases", {
      comment: "current = the release folder CloudFront serves",
    });

    const viewerRequest = new cloudfront.Function(this, "ViewerRequest", {
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      keyValueStore: releases,
      comment: "apex->www redirect, index.html, current release",
      code: cloudfront.FunctionCode.fromInline(
        readFileSync(join(here, "viewer-request.js"), "utf8")
          .replace("__KVS_ID__", releases.keyValueStoreId)
          .replace("__APEX__", cfg.customDomain ? cfg.domain : "")
          .replace("__WWW__", www),
      ),
    });

    const headers = new cloudfront.ResponseHeadersPolicy(this, "SecurityHeaders", {
      securityHeadersBehavior: {
        strictTransportSecurity: { accessControlMaxAge: Duration.days(365), includeSubdomains: false, override: true },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.DENY, override: true },
        referrerPolicy: { referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN, override: true },
      },
    });

    // DNS stays at Namecheap, so the certificate is validated by a CNAME you add
    // there by hand; the deploy waits until it is in place.
    const certificate = cfg.customDomain
      ? new acm.Certificate(this, "Certificate", {
          domainName: www,
          subjectAlternativeNames: [cfg.domain],
          validation: acm.CertificateValidation.fromDns(),
        })
      : undefined;

    const distribution = new cloudfront.Distribution(this, "Site", {
      comment: `Portfolio ${www}`,
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: headers,
        functionAssociations: [{ function: viewerRequest, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST }],
        compress: true,
      },
      // A missing key comes back from S3 as 403 (no list permission): show the site's 404 page.
      errorResponses: [403, 404].map((httpStatus) => ({
        httpStatus,
        responseHttpStatus: 404,
        responsePagePath: "/404.html",
        ttl: Duration.minutes(1),
      })),
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      ...(certificate
        ? { certificate, domainNames: [www, cfg.domain], minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021 }
        : {}),
    });
    return { bucket, releases, distribution };
  }
}
