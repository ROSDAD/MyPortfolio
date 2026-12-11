"use client";
import { Alert, Box, Button, Stack, TextField } from "@mui/material";
import { useId, useState, type FormEvent } from "react";
import { ContactError, TURNSTILE_SITE_KEY, sendContactMessage } from "@/lib/contact";
import { useTurnstile } from "./useTurnstile";

type Status = { kind: "idle" | "sending" | "sent" } | { kind: "error"; message: string };

/** Loaded on demand (see ContactSection): text fields and the spam check are not needed for first paint. */
export function ContactForm() {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const statusId = useId();
  const { ref: turnstileRef, token, failed: turnstileFailed, reset: resetTurnstile } = useTurnstile(TURNSTILE_SITE_KEY);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setStatus({ kind: "sending" });
    try {
      await sendContactMessage({
        name: String(data.get("name") ?? ""),
        email: String(data.get("email") ?? ""),
        message: String(data.get("message") ?? ""),
        website: String(data.get("website") ?? ""),
        token,
      });
      form.reset();
      setStatus({ kind: "sent" });
    } catch (err) {
      setStatus({
        kind: "error",
        message: err instanceof ContactError && err.status ? err.message : "The message could not be sent.",
      });
    } finally {
      resetTurnstile();
    }
  }

  const sending = status.kind === "sending";

  return (
    <>
      <Box component="form" onSubmit={onSubmit} aria-describedby={statusId}>
        <Stack sx={{ gap: 2 }}>
          <TextField name="name" label="Name" required autoComplete="name" slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField name="email" label="Email address" type="email" required autoComplete="email" slotProps={{ htmlInput: { maxLength: 254 } }} />
          <TextField name="message" label="Message" required multiline minRows={4} slotProps={{ htmlInput: { maxLength: 2000 } }} />
          {/* Honeypot: hidden from people and screen readers; bots that fill it are rejected. */}
          <Box aria-hidden="true" className="visually-hidden">
            <label>
              Website
              <input name="website" type="text" tabIndex={-1} autoComplete="off" />
            </label>
          </Box>
          <Box ref={turnstileRef} sx={{ minHeight: 65 }} />
          {turnstileFailed && (
            <Alert severity="warning">The spam check could not load. Please email directly below.</Alert>
          )}
          <Button type="submit" variant="contained" size="large" disabled={sending || !token}>
            {sending ? "Sending…" : "Send message"}
          </Button>
        </Stack>
      </Box>
      <Box id={statusId} aria-live="polite" sx={{ mt: 2 }}>
        {status.kind === "sent" && (
          <Alert severity="success" onClose={() => setStatus({ kind: "idle" })}>
            Thanks! Roshan has your message and will reply to your email.
          </Alert>
        )}
        {status.kind === "error" && (
          <Alert severity="error" onClose={() => setStatus({ kind: "idle" })}>
            {status.message} Please try again, or email directly below.
          </Alert>
        )}
      </Box>
    </>
  );
}
