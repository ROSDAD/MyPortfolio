"use client";
import { Box, Link, Typography } from "@mui/material";
import dynamic from "next/dynamic";
import { profile } from "@/lib/content";

const ContactForm = dynamic(() => import("./ContactForm").then((m) => m.ContactForm), {
  ssr: false,
  // Same height as the form, so nothing jumps when it arrives.
  loading: () => <Box sx={{ minHeight: 330 }} aria-busy="true" />,
});

export function ContactSection() {
  return (
    <Box sx={{ maxWidth: 560, mx: "auto" }}>
      <ContactForm />
      <Typography sx={{ mt: 3, textAlign: "center" }}>
        Email:{" "}
        <Link href={`mailto:${profile.contact.email}`} color="inherit" sx={{ fontWeight: 600 }}>
          {profile.contact.email}
        </Link>
      </Typography>
    </Box>
  );
}
