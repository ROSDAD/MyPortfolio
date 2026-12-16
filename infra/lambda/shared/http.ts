// Helpers shared by the contact and chat Lambdas.
import { createHash } from "node:crypto";
import { ConditionalCheckFailedException, type DynamoDBClient, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import type { APIGatewayProxyResultV2 } from "aws-lambda";

export const json = (statusCode: number, body: object): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

/** One-way hash so counters and logs never hold a raw IP or session id. */
export const hashId = (value: string) => createHash("sha256").update(value).digest("hex").slice(0, 32);

/** How a browser's random id is stored, in the chat log and the visit table alike, so the two can be matched. */
export const visitorKey = (visitor: string) => hashId(`visitor:${visitor}`).slice(0, 8);

/**
 * Atomically increments a counter in the rate-limit table; false once it would
 * pass `limit`. Returns the new count when under the limit.
 */
export async function underLimit(
  ddb: DynamoDBClient,
  table: string,
  key: string,
  limit: number,
  ttlSeconds: number,
): Promise<number | false> {
  try {
    const r = await ddb.send(
      new UpdateItemCommand({
        TableName: table,
        Key: { pk: { S: key } },
        UpdateExpression: "ADD #c :one SET expiresAt = if_not_exists(expiresAt, :exp)",
        ConditionExpression: "attribute_not_exists(#c) OR #c < :limit",
        ExpressionAttributeNames: { "#c": "count" },
        ExpressionAttributeValues: {
          ":one": { N: "1" },
          ":limit": { N: String(limit) },
          ":exp": { N: String(Math.floor(Date.now() / 1000) + ttlSeconds) },
        },
        ReturnValues: "UPDATED_NEW",
      }),
    );
    return Number(r.Attributes?.count?.N ?? 1);
  } catch (e) {
    if (e instanceof ConditionalCheckFailedException) return false;
    throw e;
  }
}
