// POST /contact: validate, check Turnstile, rate-limit, then email Roshan via SES.
// Nothing is stored except short-lived rate-limit counters (hashed IPs, auto-expiring).
import { createHash } from "node:crypto";
import { ConditionalCheckFailedException, DynamoDBClient, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { GetParameterCommand, SSMClient } from "@aws-sdk/client-ssm";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { validateContact } from "./validate";

const env = {
  table: process.env.TABLE_NAME!,
  to: process.env.CONTACT_TO!,
  from: process.env.CONTACT_FROM!,
  secretParam: process.env.TURNSTILE_SECRET_PARAM!,
  hostnames: (process.env.ALLOWED_HOSTNAMES ?? "").split(",").filter(Boolean),
  perIpPerHour: Number(process.env.PER_IP_PER_HOUR ?? 3),
  perDay: Number(process.env.PER_DAY ?? 50),
};

const ddb = new DynamoDBClient({});
const ses = new SESv2Client({});
const ssm = new SSMClient({});

// Read once per cold start, never logged.
let secret: Promise<string> | undefined;
function turnstileSecret(): Promise<string> {
  secret ??= ssm
    .send(new GetParameterCommand({ Name: env.secretParam, WithDecryption: true }))
    .then((r) => r.Parameter?.Value ?? "");
  return secret;
}

const json = (statusCode: number, body: object): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const form = new URLSearchParams({ secret: await turnstileSecret(), response: token, remoteip: ip });
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return false;
  const r = (await res.json()) as { success: boolean; hostname?: string };
  // The token must come from one of our own pages, not a widget embedded elsewhere.
  return r.success && (env.hostnames.length === 0 || env.hostnames.includes(r.hostname ?? ""));
}

/** Atomically increments a counter; false once it would pass `limit`. */
async function underLimit(key: string, limit: number, ttlSeconds: number): Promise<boolean> {
  try {
    await ddb.send(
      new UpdateItemCommand({
        TableName: env.table,
        Key: { pk: { S: key } },
        UpdateExpression: "ADD #c :one SET expiresAt = if_not_exists(expiresAt, :exp)",
        ConditionExpression: "attribute_not_exists(#c) OR #c < :limit",
        ExpressionAttributeNames: { "#c": "count" },
        ExpressionAttributeValues: {
          ":one": { N: "1" },
          ":limit": { N: String(limit) },
          ":exp": { N: String(Math.floor(Date.now() / 1000) + ttlSeconds) },
        },
      }),
    );
    return true;
  } catch (e) {
    if (e instanceof ConditionalCheckFailedException) return false;
    throw e;
  }
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  let body: unknown;
  try {
    body = JSON.parse(event.body ?? "");
  } catch {
    return json(400, { error: "Body must be JSON." });
  }
  const v = validateContact(body);
  if (!v.ok) return json(400, { error: v.error });
  const { name, email, message, token } = v.value;

  const ip = event.requestContext.http.sourceIp;
  if (!(await verifyTurnstile(token, ip))) return json(403, { error: "Spam check failed. Please try again." });

  const now = new Date().toISOString();
  const ipHash = createHash("sha256").update(ip).digest("hex").slice(0, 32);
  if (!(await underLimit(`contact#ip#${ipHash}#${now.slice(0, 13)}`, env.perIpPerHour, 2 * 3600))) {
    return json(429, { error: "Too many messages from your network. Please try again in an hour." });
  }
  if (!(await underLimit(`contact#all#${now.slice(0, 10)}`, env.perDay, 2 * 86400))) {
    return json(429, { error: "The contact form is busy today. Please email Roshan directly." });
  }

  await ses.send(
    new SendEmailCommand({
      FromEmailAddress: `Portfolio contact form <${env.from}>`,
      Destination: { ToAddresses: [env.to] },
      ReplyToAddresses: [email],
      Content: {
        Simple: {
          Subject: { Data: `Portfolio message from ${name}`, Charset: "UTF-8" },
          Body: {
            Text: { Data: `From: ${name} <${email}>\nSent: ${now}\n\n${message}\n`, Charset: "UTF-8" },
          },
        },
      },
    }),
  );
  return json(200, { ok: true });
}
