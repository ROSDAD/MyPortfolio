"use client";
import { Box, Card, CardContent, CardMedia, Link, Typography } from "@mui/material";
import { certifications, formatMonth } from "@/lib/content";
import type { Certification } from "@/lib/types";
import { asset } from "@/lib/asset";
import { tokens } from "@/theme/theme";
import { useHighlight } from "./shared";

function CertCard({ cert, highlight }: { cert: Certification; highlight?: string }) {
  const { ref, active, sx } = useHighlight<HTMLDivElement>(cert.id, highlight);
  return (
    <Card
      ref={ref}
      component="article"
      aria-current={active ? "true" : undefined}
      sx={{ bgcolor: "rgba(255,255,255,0.12)", textAlign: "center", ...sx }}
    >
      {cert.image && (
        <CardMedia
          component="img"
          image={asset(cert.image)}
          alt={`${cert.code} badge`}
          loading="lazy"
          width={360}
          height={360}
          sx={{ width: 180, height: 180, mx: "auto", mt: 2, objectFit: "contain" }}
        />
      )}
      <CardContent>
        <Typography component="h3" variant="subtitle1" sx={{ color: tokens.accent, fontWeight: 600 }}>
          {cert.name}
        </Typography>
        {cert.issued && <Typography variant="body2">Issued {formatMonth(cert.issued)}</Typography>}
        <Link href={cert.verifyUrl} target="_blank" rel="noopener noreferrer" color="inherit" sx={{ fontWeight: 600 }}>
          Verify on Credly
        </Link>
      </CardContent>
    </Card>
  );
}

export function CertificationsSection({ highlight }: { highlight?: string }) {
  return (
    <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
      {certifications.map((c) => (
        <CertCard key={c.id} cert={c} highlight={highlight} />
      ))}
    </Box>
  );
}
