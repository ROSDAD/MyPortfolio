"use client";
import { Alert, Box, Button, Stack, TextField } from "@mui/material";
import { useId, useState, type FormEvent } from "react";
import { sendContactMessage } from "@/lib/contact";

type Status = "idle" | "sending" | "sent" | "error";

/** Loaded on demand (see ContactSection): text fields and the email client are not needed for first paint. */
export function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");
  const statusId = useId();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setStatus("sending");
    try {
      await sendContactMessage({
        name: String(data.get("name") ?? ""),
        email: String(data.get("email") ?? ""),
        message: String(data.get("message") ?? ""),
      });
      form.reset();
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      <Box component="form" onSubmit={onSubmit} aria-describedby={statusId}>
        <Stack sx={{ gap: 2 }}>
          <TextField name="name" label="Name" required autoComplete="name" slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField name="email" label="Email address" type="email" required autoComplete="email" slotProps={{ htmlInput: { maxLength: 200 } }} />
          <TextField name="message" label="Message" required multiline minRows={4} slotProps={{ htmlInput: { maxLength: 2000 } }} />
          <Button type="submit" variant="contained" size="large" disabled={status === "sending"}>
            {status === "sending" ? "Sending…" : "Send message"}
          </Button>
        </Stack>
      </Box>
      <Box id={statusId} aria-live="polite" sx={{ mt: 2 }}>
        {status === "sent" && (
          <Alert severity="success" onClose={() => setStatus("idle")}>
            Thanks! Roshan has your message and will reply to your email.
          </Alert>
        )}
        {status === "error" && (
          <Alert severity="error" onClose={() => setStatus("idle")}>
            The message could not be sent. Please try again, or email directly below.
          </Alert>
        )}
      </Box>
    </>
  );
}
