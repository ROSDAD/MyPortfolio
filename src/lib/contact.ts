// Interim contact delivery via EmailJS (the maintained @emailjs/browser package,
// same service/template as the old site). Phase 2 replaces this with
// API Gateway + Lambda + SES; only this file changes when that happens.
import emailjs from "@emailjs/browser";

// EmailJS IDs and the public key are designed to be shipped to the browser.
const EMAILJS = {
  serviceId: process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID ?? "service_4qyi368",
  templateId: process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID ?? "template_bl0fmth",
  publicKey: process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY ?? "sgNWQhiLZgCVy5ptJ",
};

export interface ContactMessage {
  name: string;
  email: string;
  message: string;
}

export async function sendContactMessage(msg: ContactMessage): Promise<void> {
  // Template variable names are the ones the existing EmailJS template expects.
  await emailjs.send(
    EMAILJS.serviceId,
    EMAILJS.templateId,
    { from_name: msg.name, reply_mail: msg.email, message: msg.message },
    { publicKey: EMAILJS.publicKey },
  );
}
