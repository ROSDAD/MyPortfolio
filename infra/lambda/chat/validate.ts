// Validates POST /chat bodies. Everything here is untrusted visitor input.

export const CHAT_LIMITS = {
  message: 1000,
  /** Earlier turns sent back for context; older ones are dropped by the client. */
  historyTurns: 6,
  historyText: 2000,
} as const;

export type ChatRole = "recruiter" | "explorer";

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

/** Where the question came from, for the daily digest. Never identifying. */
export interface VisitContext {
  device?: "desktop" | "tablet" | "phone";
  /** An IANA time zone such as America/Chicago: a rough region, not a location. */
  timeZone?: string;
  /** The referring site, as a bare domain. */
  from?: string;
  /** A random id kept in the visitor's browser (hashed before it is stored). */
  visitor?: string;
}

export interface ChatRequest {
  message: string;
  sessionId: string;
  role: ChatRole;
  history: ChatTurn[];
  context: VisitContext;
}

const TIME_ZONE = /^[A-Za-z]+(?:\/[A-Za-z0-9_+-]+){0,2}$/;
const DOMAIN = /^(?=.{1,100}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

/** Keeps only well-formed context fields; anything else is dropped, never an error. */
export function cleanContext(input: unknown): VisitContext {
  if (!isRecord(input)) return {};
  const out: VisitContext = {};
  if (input.device === "desktop" || input.device === "tablet" || input.device === "phone") out.device = input.device;
  if (typeof input.timeZone === "string" && input.timeZone.length <= 40 && TIME_ZONE.test(input.timeZone)) out.timeZone = input.timeZone;
  if (typeof input.from === "string") {
    const from = input.from.toLowerCase();
    if (DOMAIN.test(from)) out.from = from;
  }
  if (typeof input.visitor === "string" && SESSION_ID.test(input.visitor)) out.visitor = input.visitor;
  return out;
}

type Result = { ok: true; value: ChatRequest } | { ok: false; error: string };

const SESSION_ID = /^[A-Za-z0-9-]{16,64}$/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function validateChat(body: unknown): Result {
  if (!isRecord(body)) return { ok: false, error: "Body must be a JSON object." };

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return { ok: false, error: "Please type a question." };
  if (message.length > CHAT_LIMITS.message) {
    return { ok: false, error: `Please keep questions under ${CHAT_LIMITS.message} characters.` };
  }

  if (typeof body.sessionId !== "string" || !SESSION_ID.test(body.sessionId)) {
    return { ok: false, error: "Missing or invalid session." };
  }

  const role: ChatRole = body.role === "recruiter" ? "recruiter" : "explorer";

  const rawHistory = body.history === undefined ? [] : body.history;
  if (!Array.isArray(rawHistory)) return { ok: false, error: "History must be a list." };
  const history: ChatTurn[] = [];
  for (const t of rawHistory.slice(-CHAT_LIMITS.historyTurns)) {
    if (!isRecord(t) || (t.role !== "user" && t.role !== "assistant") || typeof t.text !== "string") {
      return { ok: false, error: "Invalid history entry." };
    }
    const text = t.text.trim().slice(0, CHAT_LIMITS.historyText);
    if (text) history.push({ role: t.role, text });
  }
  // Bedrock needs alternating turns that start with the user.
  while (history.length && history[0]!.role !== "user") history.shift();
  const alternating = history.every((t, i) => t.role === (i % 2 === 0 ? "user" : "assistant"));
  if (!alternating) return { ok: false, error: "History turns must alternate." };
  if (history.length % 2 === 1) history.pop();

  return { ok: true, value: { message, sessionId: body.sessionId, role, history, context: cleanContext(body.context) } };
}
