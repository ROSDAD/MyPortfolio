import { App, Tags } from "aws-cdk-lib";
import { PortfolioStack, type PortfolioConfig } from "../lib/portfolio-stack";

const app = new App();
const ctx = (key: string) => app.node.tryGetContext(key);

const config: PortfolioConfig = {
  domain: ctx("domain"),
  // `cdk deploy -c customDomain=true` attaches www + apex (needs the ACM CNAME in Namecheap).
  hosting: String(ctx("hosting")) === "true",
  customDomain: String(ctx("customDomain")) === "true",
  contactTo: ctx("contactTo"),
  contactFrom: ctx("contactFrom"),
  budgetEmail: ctx("budgetEmail"),
  monthlyBudgetUsd: Number(ctx("monthlyBudgetUsd")),
  githubRepo: ctx("githubRepo"),
  githubEnvironment: ctx("githubEnvironment"),
  turnstileSecretParam: ctx("turnstileSecretParam"),
  chatEnabled: String(ctx("chatEnabled")) === "true",
  chatModelId: ctx("chatModelId"),
  chatMonthlyBudgetUsd: Number(ctx("chatMonthlyBudgetUsd")),
  chatPrices: ctx("chatPrices"),
};

const stack = new PortfolioStack(app, "Portfolio", config, {
  // us-east-1: CloudFront only accepts certificates from this region.
  env: { account: ctx("account"), region: "us-east-1" },
  description: "roshandadlani.com: static site, contact API, Roshan Copilot, budget, GitHub deploy role",
});
Tags.of(stack).add("project", "portfolio");
