// Roshan's Assistant client: browser -> API Gateway -> Lambda -> Bedrock (infra/lambda/chat).
// The Lambda answers only from content/ and returns desktop actions, which the
// window manager validates again before running (src/lib/desktop-actions.ts).
import { CONTACT_API_URL } from "./contact";
import type { Role } from "./roles";

/** The chat route sits next to /contact on the same HTTP API. */
export function chatUrlFrom(contactUrl: string): string {
  return /\/contact\/?$/.test(contactUrl) ? contactUrl.replace(/\/contact\/?$/, "/chat") : "";
}

export const CHAT_API_URL = process.env.NEXT_PUBLIC_CHAT_API_URL ?? chatUrlFrom(CONTACT_API_URL);

/** Same limits as the Lambda (infra/lambda/chat/validate.ts). */
/** Set in sessionStorage once the visitor opens the assistant; until then it asks for attention. */
export const COPILOT_OPENED_KEY = "portfolio.copilot.opened";

export const COPILOT_LIMITS = { message: 1000, historyTurns: 6 } as const;

export type EvidenceKind = "project" | "experience" | "certification";

export interface CopilotCard {
  title: string;
  points: { text: string; evidence?: { kind: EvidenceKind; id: string } }[];
}

export interface CopilotReply {
  answer: string;
  card?: CopilotCard;
  sources: string[];
  /** Untrusted: pass each to the window manager's run(), which checks the allowlist. */
  actions: unknown[];
  /** Questions left in this session today. */
  remaining?: number;
}

export type CopilotMessage =
  | { from: "visitor"; text: string }
  | { from: "copilot"; reply: CopilotReply }
  | { from: "notice"; text: string };

export class CopilotError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** "budget" | "session" | "ip" for the limits; then asking again won't help today. */
    readonly code?: string,
  ) {
    super(message);
  }
}

const SESSION_KEY = "portfolio.copilot.session";
let fallbackId: string | undefined;

/** One id per browser tab, for the per-session daily limit. Not tied to the visitor. */
export function sessionId(): string {
  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved && /^[A-Za-z0-9-]{16,64}$/.test(saved)) return saved;
    const id = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    // Storage blocked: a fresh id per page load still works.
    return (fallbackId ??= crypto.randomUUID());
  }
}

/**
 * The last few turns, oldest first, as the Lambda expects them: starting with the
 * visitor and alternating. Notices (errors, limits) are not part of the conversation.
 */
export function buildHistory(messages: CopilotMessage[]): { role: "user" | "assistant"; text: string }[] {
  const turns: { role: "user" | "assistant"; text: string }[] = [];
  for (const m of messages) {
    if (m.from === "notice") continue;
    const turn = m.from === "visitor" ? { role: "user" as const, text: m.text } : { role: "assistant" as const, text: m.reply.answer };
    // A visitor message whose answer failed is replaced by the next one.
    if (turns.at(-1)?.role === turn.role) turns.pop();
    turns.push(turn);
  }
  if (turns.at(-1)?.role === "user") turns.pop();
  const recent = turns.slice(-COPILOT_LIMITS.historyTurns);
  return recent[0]?.role === "assistant" ? recent.slice(1) : recent;
}

export async function askCopilot(message: string, role: Role, history: CopilotMessage[], signal?: AbortSignal): Promise<CopilotReply> {
  if (!CHAT_API_URL) throw new CopilotError("Roshan's Assistant is not configured on this copy of the site.", 0);
  let res: Response;
  try {
    res = await fetch(CHAT_API_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message, role, sessionId: sessionId(), history: buildHistory(history) }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new CopilotError("Couldn't reach Roshan's Assistant. Check your connection and try again.", 0);
  }
  const body = (await res.json().catch(() => ({}))) as Partial<CopilotReply> & { error?: string; code?: string };
  if (!res.ok) throw new CopilotError(body.error ?? "Roshan's Assistant couldn't answer that. Please try again.", res.status, body.code);
  if (typeof body.answer !== "string") throw new CopilotError("Roshan's Assistant sent an answer this page couldn't read.", res.status);
  return {
    answer: body.answer,
    card: body.card,
    sources: Array.isArray(body.sources) ? body.sources.filter((s): s is string => typeof s === "string") : [],
    actions: Array.isArray(body.actions) ? body.actions : [],
    remaining: typeof body.remaining === "number" ? body.remaining : undefined,
  };
}
