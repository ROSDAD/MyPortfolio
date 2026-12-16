// POST /chat: Roshan's Assistant. Validate, check the monthly budget and per-visitor
// limits, ask Bedrock (grounded in content/ only), validate its structured reply,
// then log the exchange for the daily digest. No names, emails or IPs are stored;
// the device type, browser time zone and referring domain are, when sent.
import { BedrockRuntimeClient, ConverseCommand, type Message } from "@aws-sdk/client-bedrock-runtime";
import { DynamoDBClient, GetItemCommand, PutItemCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { randomUUID } from "node:crypto";
import { hashId, json, underLimit } from "../shared/http";
import { costMicroUsd, monthKey } from "./budget";
import { cleanReply, replyTool, systemBlocks, type Reply } from "./prompt";
import { validateChat, type VisitContext } from "./validate";

const env = {
  /** Off until Bedrock model access is granted: the panel works, questions get OFFLINE_MESSAGE. */
  enabled: process.env.CHAT_ENABLED === "true",
  limitsTable: process.env.TABLE_NAME!,
  logTable: process.env.LOG_TABLE_NAME!,
  modelId: process.env.MODEL_ID!,
  perSessionPerDay: Number(process.env.PER_SESSION_PER_DAY ?? 20),
  perIpPerDay: Number(process.env.PER_IP_PER_DAY ?? 60),
  monthlyBudgetMicroUsd: Math.round(Number(process.env.MONTHLY_BUDGET_USD ?? 5) * 1_000_000),
  prices: {
    input: Number(process.env.INPUT_USD_PER_MTOK ?? 1),
    output: Number(process.env.OUTPUT_USD_PER_MTOK ?? 5),
    cacheWrite: Number(process.env.CACHE_WRITE_MULTIPLIER ?? 1.25),
    cacheRead: Number(process.env.CACHE_READ_MULTIPLIER ?? 0.25),
  },
  logDays: Number(process.env.LOG_RETENTION_DAYS ?? 90),
};

const ddb = new DynamoDBClient({});
const bedrock = new BedrockRuntimeClient({ maxAttempts: 3, retryMode: "adaptive" });

const BUDGET_MESSAGE =
  "Roshan's Assistant has reached its demo limit for this month. You can still browse every window, or reach Roshan through the Contact window or LinkedIn.";

export const OFFLINE_MESSAGE =
  "Roshan's Assistant isn't switched on yet. Until it is, every window is open to browse, and the Contact window reaches Roshan directly.";

const budgetKey = () => `chat#budget#${monthKey()}`;

async function spentMicroUsd(): Promise<number> {
  const r = await ddb.send(new GetItemCommand({ TableName: env.limitsTable, Key: { pk: { S: budgetKey() } } }));
  return Number(r.Item?.microUsd?.N ?? 0);
}

async function addSpend(microUsd: number) {
  await ddb.send(
    new UpdateItemCommand({
      TableName: env.limitsTable,
      Key: { pk: { S: budgetKey() } },
      UpdateExpression: "ADD microUsd :c SET expiresAt = if_not_exists(expiresAt, :exp)",
      ExpressionAttributeValues: {
        ":c": { N: String(microUsd) },
        ":exp": { N: String(Math.floor(Date.now() / 1000) + 62 * 86400) },
      },
    }),
  );
}

/** A link offered under an answer, in words for the digest: "Experience", "Projects: Python", "Résumé". */
export function linkName(a: Record<string, unknown>): string {
  const cap = (s: unknown) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  switch (a.type) {
    case "open_app": {
      const tag = (a.filter as { tag?: unknown } | undefined)?.tag;
      return tag ? `${cap(a.app)}: ${String(tag)}` : cap(a.app);
    }
    case "filter_projects":
      return `Projects: ${String(a.tag)}`;
    case "highlight_skill":
      return `Skills: ${String(a.skill)}`;
    case "open_resume":
      return "Résumé";
    case "open_evidence":
      return `${cap(a.kind)}: ${String(a.id)}`;
    default:
      return String(a.type);
  }
}

async function logExchange(item: { session: string; role: string; question: string; reply: Reply; microUsd: number; context: VisitContext }) {
  const { device, timeZone, from } = item.context;
  // Hashed like the session id, so the log never holds the browser's own id.
  const visitor = item.context.visitor ? hashId(`visitor:${item.context.visitor}`).slice(0, 8) : undefined;
  const now = new Date();
  await ddb.send(
    new PutItemCommand({
      TableName: env.logTable,
      Item: {
        day: { S: now.toISOString().slice(0, 10) },
        at: { S: `${now.toISOString()}#${randomUUID().slice(0, 8)}` },
        session: { S: item.session },
        role: { S: item.role },
        question: { S: item.question },
        answer: { S: item.reply.answer },
        ...(item.reply.card ? { card: { S: JSON.stringify(item.reply.card) } } : {}),
        sources: { S: item.reply.sources.join(", ") },
        actions: { S: item.reply.actions.map(linkName).join(", ") },
        microUsd: { N: String(item.microUsd) },
        ...(device ? { device: { S: device } } : {}),
        ...(timeZone ? { timeZone: { S: timeZone } } : {}),
        ...(from ? { from: { S: from } } : {}),
        ...(visitor ? { visitor: { S: visitor } } : {}),
        expiresAt: { N: String(Math.floor(now.getTime() / 1000) + env.logDays * 86400) },
      },
    }),
  );
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  // Checked first, so nothing is counted, logged or sent to Bedrock while switched off.
  if (!env.enabled) return json(503, { error: OFFLINE_MESSAGE, code: "offline" });
  let body: unknown;
  try {
    body = JSON.parse(event.body ?? "");
  } catch {
    return json(400, { error: "Body must be JSON." });
  }
  const v = validateChat(body);
  if (!v.ok) return json(400, { error: v.error });
  const { message, sessionId, role, history, context } = v.value;

  if ((await spentMicroUsd()) >= env.monthlyBudgetMicroUsd) {
    return json(429, { error: BUDGET_MESSAGE, code: "budget" });
  }

  const day = new Date().toISOString().slice(0, 10);
  const session = hashId(sessionId);
  const used = await underLimit(ddb, env.limitsTable, `chat#s#${session}#${day}`, env.perSessionPerDay, 2 * 86400);
  if (used === false) {
    return json(429, {
      error: "That's all the questions for today in this session. Every window is still open to browse, and the Contact window reaches Roshan directly.",
      code: "session",
    });
  }
  const ip = hashId(event.requestContext.http.sourceIp);
  if ((await underLimit(ddb, env.limitsTable, `chat#ip#${ip}#${day}`, env.perIpPerDay, 2 * 86400)) === false) {
    return json(429, { error: "Too many questions from your network today. Please try again tomorrow.", code: "ip" });
  }

  const messages: Message[] = [
    ...history.map((t) => ({ role: t.role, content: [{ text: t.text }] })),
    { role: "user", content: [{ text: message }] },
  ];

  let reply: Reply | null = null;
  let microUsd = 0;
  try {
    const r = await bedrock.send(
      new ConverseCommand({
        modelId: env.modelId,
        // The visitor's own words decide which on-request FAQ answers the model sees.
        system: systemBlocks(role, [...history.filter((t) => t.role === "user").map((t) => t.text), message].join("\n")),
        messages,
        toolConfig: { tools: [replyTool], toolChoice: { tool: { name: "reply" } } },
        inferenceConfig: { maxTokens: 800, temperature: 0.2 },
      }),
    );
    microUsd = costMicroUsd(r.usage ?? {}, env.prices);
    const toolUse = r.output?.message?.content?.find((c) => c.toolUse?.name === "reply")?.toolUse;
    reply = cleanReply(toolUse?.input);
  } catch (e) {
    console.error("bedrock_error", (e as Error).name, (e as Error).message);
    return json(503, { error: "Roshan's Assistant is unavailable right now. Please try again in a moment." });
  }
  if (microUsd) await addSpend(microUsd);

  reply ??= {
    answer: "Sorry, I couldn't put an answer together for that. Could you rephrase it, or ask about Roshan's experience, projects or skills?",
    sources: [],
    actions: [],
  };

  try {
    await logExchange({ session: session.slice(0, 8), role, question: message, reply, microUsd, context });
  } catch (e) {
    // The visitor still gets their answer if logging fails.
    console.error("log_error", (e as Error).name);
  }

  return json(200, { ...reply, remaining: Math.max(0, env.perSessionPerDay - used) });
}
