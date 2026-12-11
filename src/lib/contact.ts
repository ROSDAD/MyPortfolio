// Contact delivery: browser -> API Gateway -> Lambda -> SES (infra/lambda/contact).
// Both values are public by design: the API URL is a public endpoint and the
// Turnstile site key is meant to be embedded in pages. The secret stays in AWS.

export const CONTACT_API_URL = process.env.NEXT_PUBLIC_CONTACT_API_URL ?? "";

// Cloudflare's documented always-pass test key keeps local dev working without the real one.
export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ??
  (process.env.NODE_ENV === "production" ? "0x4AAAAAAGqHztrRO-lHHneh" : "1x00000000000000000000AA");

export interface ContactMessage {
  name: string;
  email: string;
  message: string;
  /** Turnstile response token. */
  token: string;
  /** Honeypot: always empty for real visitors. */
  website?: string;
}

export class ContactError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function sendContactMessage(msg: ContactMessage): Promise<void> {
  if (!CONTACT_API_URL) throw new ContactError("The contact form is not configured.", 0);
  const res = await fetch(CONTACT_API_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(msg),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ContactError(body.error ?? "The message could not be sent.", res.status);
  }
}
