"use client";
import { Box, Divider, Stack, Typography } from "@mui/material";
import { useEffect, useRef, type ReactNode } from "react";
import { tokens } from "@/theme/theme";

/** Scrolls the highlighted item into view once and returns the outline style for it. */
export function useHighlight<T extends HTMLElement>(id: string, highlight?: string) {
  const ref = useRef<T>(null);
  const active = highlight === id;
  useEffect(() => {
    if (!active || !ref.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [active]);
  const sx = active
    ? { outline: `2px solid ${tokens.accent}`, outlineOffset: 4, borderRadius: 1, scrollMarginTop: 16 }
    : { scrollMarginTop: 16 };
  return { ref, active, sx };
}

/** One timeline entry: title + right-aligned meta, subtitle + right-aligned period, then body. */
export function Entry({
  id,
  highlight,
  title,
  titleMeta,
  subtitle,
  period,
  children,
}: {
  id: string;
  highlight?: string;
  title: string;
  titleMeta?: string;
  subtitle: string;
  period: string;
  children?: ReactNode;
}) {
  const { ref, active, sx } = useHighlight<HTMLElement>(id, highlight);
  return (
    <Box component="article" ref={ref} aria-current={active ? "true" : undefined} sx={{ py: 2, ...sx }}>
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ alignItems: { sm: "baseline" }, justifyContent: "space-between", gap: 0.5 }}>
        <Typography component="h3" variant="h6" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        {titleMeta && (
          <Typography sx={{ color: tokens.accent, fontStyle: "italic" }}>{titleMeta}</Typography>
        )}
      </Stack>
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", gap: 0.5, mb: 1 }}>
        <Typography sx={{ color: tokens.accent, fontStyle: "italic" }}>{subtitle}</Typography>
        <Typography component="p" variant="body2" sx={{ color: tokens.accent, fontStyle: "italic", whiteSpace: "nowrap" }}>
          {period}
        </Typography>
      </Stack>
      {children}
    </Box>
  );
}

export function EntryList({ children }: { children: ReactNode }) {
  return <Stack divider={<Divider flexItem sx={{ borderColor: "rgba(255,255,255,0.25)" }} />}>{children}</Stack>;
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 3, "& li": { mb: 0.75, lineHeight: 1.6 } }}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </Box>
  );
}
