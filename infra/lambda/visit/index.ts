// POST /visit: counts site visitors for the daily digest. One row per browser per
// Central day: when they first and last came, how many times they opened the site,
// which views they picked, and their device, time zone and referring site. The
// browser's random id is hashed the same way as in the chat logs, so the digest can
// tell which visitors used the assistant. No names, emails or IPs are stored.
import { DynamoDBClient, UpdateItemCommand, type AttributeValue } from "@aws-sdk/client-dynamodb";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { centralDayOf } from "../shared/central";
import { hashId, underLimit, visitorKey } from "../shared/http";
import { isAutomated, validateVisit, type VisitRequest } from "./validate";

const env = {
  visitTable: process.env.VISIT_TABLE_NAME!,
  limitsTable: process.env.TABLE_NAME!,
  /** Only the live site counts; local development and other pages don't. */
  origins: (process.env.ALLOWED_ORIGINS ?? "").split(",").filter(Boolean),
  perIpPerDay: Number(process.env.PER_IP_PER_DAY ?? 200),
  logDays: Number(process.env.LOG_RETENTION_DAYS ?? 90),
};

const ddb = new DynamoDBClient({});

/** Nothing to say back: the page sends this with navigator.sendBeacon and never reads it. */
const done: APIGatewayProxyResultV2 = { statusCode: 204 };

/** The DynamoDB update for one event: first values win, counts and views add up. */
export function visitUpdate(v: VisitRequest, now: Date, logDays: number) {
  const sets = ["#first = if_not_exists(#first, :now)", "#last = :now", "expiresAt = if_not_exists(expiresAt, :exp)"];
  const adds: string[] = [];
  const names: Record<string, string> = { "#first": "first", "#last": "last" };
  const values: Record<string, AttributeValue> = {
    ":now": { S: now.toISOString() },
    ":exp": { N: String(Math.floor(now.getTime() / 1000) + logDays * 86400) },
  };
  if (v.event === "load") {
    adds.push("loads :one");
    values[":one"] = { N: "1" };
  } else {
    adds.push("#roles :role");
    names["#roles"] = "roles";
    values[":role"] = { SS: [v.role!] };
  }
  // Where they came from: the first value seen today is kept.
  for (const field of ["device", "timeZone", "from"] as const) {
    const value = v.context[field];
    if (!value) continue;
    sets.push(`#${field} = if_not_exists(#${field}, :${field})`);
    names[`#${field}`] = field;
    values[`:${field}`] = { S: value };
  }
  return {
    UpdateExpression: `SET ${sets.join(", ")} ADD ${adds.join(", ")}`,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
  };
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const origin = event.headers?.origin ?? "";
  if (!env.origins.includes(origin) || isAutomated(event.headers?.["user-agent"])) return done;
  let body: unknown;
  try {
    // sendBeacon posts text/plain, so the body is a JSON string.
    body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body ?? "", "base64").toString() : event.body ?? "");
  } catch {
    return done;
  }
  const v = validateVisit(body);
  if (!v) return done;

  const now = new Date();
  const ip = hashId(event.requestContext.http.sourceIp);
  if ((await underLimit(ddb, env.limitsTable, `visit#ip#${ip}#${now.toISOString().slice(0, 10)}`, env.perIpPerDay, 2 * 86400)) === false) {
    return done;
  }
  try {
    await ddb.send(
      new UpdateItemCommand({
        TableName: env.visitTable,
        Key: { day: { S: centralDayOf(now) }, visitor: { S: visitorKey(v.visitor) } },
        ...visitUpdate(v, now, env.logDays),
      }),
    );
  } catch (e) {
    console.error("visit_error", (e as Error).name);
  }
  return done;
}
