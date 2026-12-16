// Validates POST /visit bodies. Everything here is untrusted visitor input.
import { cleanContext, type ChatRole, type VisitContext } from "../chat/validate";

export interface VisitRequest {
  /** "load": the site was opened. "view": the visitor picked a view on the lock screen. */
  event: "load" | "view";
  role?: ChatRole;
  /** The browser's own random id; hashed before it is stored. */
  visitor: string;
  context: Omit<VisitContext, "visitor">;
}

const VISITOR_ID = /^[A-Za-z0-9-]{16,64}$/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function validateVisit(body: unknown): VisitRequest | null {
  if (!isRecord(body)) return null;
  if (body.event !== "load" && body.event !== "view") return null;
  if (typeof body.visitor !== "string" || !VISITOR_ID.test(body.visitor)) return null;
  const role = body.role === "recruiter" || body.role === "explorer" ? body.role : undefined;
  if (body.event === "view" && !role) return null;
  // The id travels on its own; anything sent in the context is dropped.
  const context = cleanContext(body.context);
  delete context.visitor;
  return { event: body.event, ...(role ? { role } : {}), visitor: body.visitor, context };
}

/** Crawlers, link previews and automated browsers: not counted. */
const NOT_A_PERSON = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|python|curl|wget|node-fetch|axios/i;

export const isAutomated = (userAgent: string | undefined) => !userAgent || NOT_A_PERSON.test(userAgent);
