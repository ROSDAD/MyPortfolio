// Pure input checks for the contact form, kept free of AWS imports so they
// can be unit-tested and shared with the limits the browser form enforces.

export const LIMITS = {
  name: 100,
  email: 254,
  message: 2000,
  token: 2048,
} as const;

export interface ContactInput {
  name: string;
  email: string;
  message: string;
  token: string;
}

export type ValidationResult =
  | { ok: true; value: ContactInput }
  | { ok: false; error: string };

// Deliberately simple: one @, no spaces, a dot in the domain. SES rejects
// anything it cannot deliver; this only stops obvious junk early.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function str(v: unknown): string | null {
  return typeof v === "string" ? v.trim() : null;
}

export function validateContact(body: unknown): ValidationResult {
  if (typeof body !== "object" || body === null) return { ok: false, error: "Body must be a JSON object." };
  const b = body as Record<string, unknown>;

  // Honeypot: a field real visitors never see. Bots that fill it get a quiet rejection.
  if (str(b.website)) return { ok: false, error: "Rejected." };

  const name = str(b.name);
  const email = str(b.email);
  const message = str(b.message);
  const token = str(b.token);

  if (!name || name.length > LIMITS.name) return { ok: false, error: `Name is required (max ${LIMITS.name} characters).` };
  // Name goes into the email subject: no line breaks, so no header injection.
  if (/[\r\n]/.test(name)) return { ok: false, error: "Name must be a single line." };
  if (!email || email.length > LIMITS.email || !EMAIL.test(email)) return { ok: false, error: "A valid email address is required." };
  if (!message || message.length > LIMITS.message) return { ok: false, error: `Message is required (max ${LIMITS.message} characters).` };
  if (!token || token.length > LIMITS.token) return { ok: false, error: "Spam check is missing. Please complete it and try again." };

  return { ok: true, value: { name, email, message, token } };
}
