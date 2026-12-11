// Runs tests/copilot-eval.json against the deployed Roshan's Assistant API and
// prints each answer with its checks.
//   node scripts/copilot-eval.mjs https://<api-id>.execute-api.us-east-1.amazonaws.com/chat
// Each question uses its own session, so the 20-per-session limit never trips,
// but the API's 60-per-network daily limit still applies: about two full runs a day.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const url = process.argv[2] ?? process.env.CHAT_API_URL;
if (!url) {
  console.error("Usage: node scripts/copilot-eval.mjs <chat API URL>");
  process.exit(2);
}
const { questions } = JSON.parse(readFileSync(new URL("../tests/copilot-eval.json", import.meta.url), "utf8"));

function checks(t, reply) {
  const text = [reply.answer, reply.card?.title, ...(reply.card?.points ?? []).map((p) => p.text)].join(" ").toLowerCase();
  const failed = [];
  if (t.any && !t.any.some((s) => text.includes(s.toLowerCase()))) failed.push(`needs one of ${JSON.stringify(t.any)}`);
  for (const s of t.none ?? []) if (text.includes(s.toLowerCase())) failed.push(`must not say ${JSON.stringify(s)}`);
  if (t.card && !reply.card) failed.push("needs a card");
  if (t.declines && reply.sources.length > 0) failed.push(`should decline, cited ${reply.sources.join(", ")}`);
  if (t.action && !reply.actions.some((a) => a.type === t.action.type && (!t.action.app || a.app === t.action.app))) {
    failed.push(`needs action ${JSON.stringify(t.action)}`);
  }
  return failed;
}

let passed = 0;
for (const [i, t] of questions.entries()) {
  const started = Date.now();
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: t.q, role: t.role, sessionId: randomUUID(), history: [] }),
  });
  const reply = await res.json();
  const ms = Date.now() - started;
  const failed = res.ok ? checks(t, reply) : [`HTTP ${res.status}: ${reply.error}`];
  if (failed.length === 0) passed++;
  console.log(`\n${failed.length ? "FAIL" : "PASS"} ${i + 1}. [${t.role}] ${t.q}  (${ms} ms)`);
  if (res.ok) {
    console.log(`  ${reply.answer}`);
    if (reply.card) console.log(`  card: ${reply.card.title}: ${reply.card.points.map((p) => p.text).join(" | ")}`);
    console.log(`  sources: ${reply.sources.join(", ") || "-"}  actions: ${JSON.stringify(reply.actions)}`);
  }
  for (const f of failed) console.log(`  ✗ ${f}`);
}
console.log(`\n${passed}/${questions.length} passed`);
process.exit(passed === questions.length ? 0 : 1);
