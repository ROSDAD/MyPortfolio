import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "./providers";
import { siteDescription, siteTitle, siteUrl } from "@/lib/site";
import { profile } from "@/lib/content";
import { roleBootScript } from "@/lib/roles";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(`${siteUrl}/`),
  title: siteTitle,
  description: siteDescription,
  authors: [{ name: profile.name }],
  alternates: { canonical: "./" },
  openGraph: {
    type: "profile",
    title: siteTitle,
    description: siteDescription,
    url: "./",
    siteName: siteTitle,
  },
  twitter: { card: "summary", title: siteTitle, description: siteDescription },
};

export const viewport: Viewport = {
  themeColor: "#1b1b1b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: roleBootScript sets data-* attributes on <html> before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: roleBootScript }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
