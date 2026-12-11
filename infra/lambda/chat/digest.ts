// Daily digest: emails yesterday's Copilot conversations (UTC day) to Roshan.
// Runs once a day from an EventBridge schedule; sends nothing on quiet days.
import { DynamoDBClient, QueryCommand, type AttributeValue } from "@aws-sdk/client-dynamodb";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

const env = {
  logTable: process.env.LOG_TABLE_NAME!,
  to: process.env.DIGEST_TO!,
  from: process.env.DIGEST_FROM!,
};

const ddb = new DynamoDBClient({});
const ses = new SESv2Client({});

export interface LoggedExchange {
  at: string;
  session: string;
  role: string;
  question: string;
  answer: string;
  card?: string;
  sources: string;
  actions: string;
  microUsd: number;
}

const s = (item: Record<string, AttributeValue>, k: string) => item[k]?.S ?? "";

export function formatDigest(day: string, rows: LoggedExchange[]): { subject: string; text: string } {
  const sessions = new Set(rows.map((r) => r.session));
  const usd = rows.reduce((sum, r) => sum + r.microUsd, 0) / 1_000_000;
  const lines = [
    `Roshan's Assistant, ${day} (UTC)`,
    `${rows.length} question${rows.length === 1 ? "" : "s"} from ${sessions.size} visitor session${sessions.size === 1 ? "" : "s"}. Estimated model cost: $${usd.toFixed(4)}.`,
    "",
  ];
  let lastSession = "";
  for (const r of rows) {
    if (r.session !== lastSession) {
      lines.push(`=== Session ${r.session} (${r.role} view) ===`);
      lastSession = r.session;
    }
    lines.push(`[${r.at.slice(11, 16)}] Q: ${r.question}`);
    lines.push(`A: ${r.answer}`);
    if (r.card) {
      try {
        const card = JSON.parse(r.card) as { title: string; points: { text: string }[] };
        lines.push(`   Card: ${card.title}`);
        for (const p of card.points) lines.push(`   - ${p.text}`);
      } catch {
        // A malformed card is skipped, not fatal.
      }
    }
    const extras = [r.sources && `sources: ${r.sources}`, r.actions && `actions: ${r.actions}`].filter(Boolean);
    if (extras.length) lines.push(`   (${extras.join("; ")})`);
    lines.push("");
  }
  lines.push("Logs are deleted automatically after 90 days.");
  return { subject: `Assistant digest ${day}: ${rows.length} question${rows.length === 1 ? "" : "s"}`, text: lines.join("\n") };
}

export async function handler(): Promise<{ day: string; sent: number }> {
  const day = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
  const rows: LoggedExchange[] = [];
  let start: Record<string, AttributeValue> | undefined;
  do {
    const r = await ddb.send(
      new QueryCommand({
        TableName: env.logTable,
        KeyConditionExpression: "#d = :d",
        ExpressionAttributeNames: { "#d": "day" },
        ExpressionAttributeValues: { ":d": { S: day } },
        ExclusiveStartKey: start,
      }),
    );
    for (const i of r.Items ?? []) {
      rows.push({
        at: s(i, "at"),
        session: s(i, "session"),
        role: s(i, "role"),
        question: s(i, "question"),
        answer: s(i, "answer"),
        card: i.card?.S,
        sources: s(i, "sources"),
        actions: s(i, "actions"),
        microUsd: Number(i.microUsd?.N ?? 0),
      });
    }
    start = r.LastEvaluatedKey;
  } while (start);

  if (!rows.length) return { day, sent: 0 };
  // Group each visitor's questions together, in time order.
  rows.sort((a, b) => a.session.localeCompare(b.session) || a.at.localeCompare(b.at));
  const { subject, text } = formatDigest(day, rows);
  await ses.send(
    new SendEmailCommand({
      FromEmailAddress: `Roshan's Assistant <${env.from}>`,
      Destination: { ToAddresses: [env.to] },
      Content: { Simple: { Subject: { Data: subject, Charset: "UTF-8" }, Body: { Text: { Data: text, Charset: "UTF-8" } } } },
    }),
  );
  return { day, sent: rows.length };
}
