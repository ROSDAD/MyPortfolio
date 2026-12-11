"use client";
import { Box, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { ROLES, roleCopy, type Role } from "@/lib/roles";
import { prefersReducedMotion, setRole, useRole } from "./useRole";

const FADE_IN_MS = 280;
const TOTAL_MS = 800;

/** Recruiter | Explorer control at the top of the desktop, with a short fade while the view changes. */
export function RoleSwitcher() {
  const role = useRole();
  const [switchingTo, setSwitchingTo] = useState<Role | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  if (!role) return null;

  const change = (next: Role | null) => {
    if (!next || next === role || switchingTo) return;
    if (prefersReducedMotion()) {
      setRole(next);
      return;
    }
    setSwitchingTo(next);
    timers.current = [
      window.setTimeout(() => setRole(next), FADE_IN_MS),
      window.setTimeout(() => setSwitchingTo(null), TOTAL_MS),
    ];
  };

  return (
    <>
      <Box sx={{ position: "absolute", top: 12, left: "50%", transform: "translateX(-50%)", zIndex: 5 }}>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={switchingTo ?? role}
          onChange={(_, v: Role | null) => change(v)}
          aria-label="Choose your view"
          sx={{
            bgcolor: "rgba(0,0,0,0.35)",
            backdropFilter: "blur(10px)",
            borderRadius: 999,
            p: 0.5,
            "& .MuiToggleButton-root": {
              border: 0,
              borderRadius: "999px !important",
              px: 2.25,
              py: 0.5,
              color: "rgba(255,255,255,0.85)",
              fontWeight: 600,
              fontSize: 14,
              "&.Mui-selected, &.Mui-selected:hover": { bgcolor: "rgba(255,255,255,0.9)", color: "#111" },
            },
          }}
        >
          {ROLES.map((r) => (
            <ToggleButton key={r} value={r}>
              {roleCopy[r].label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>

      {switchingTo && (
        <Box
          role="status"
          sx={{
            position: "fixed",
            inset: 0,
            zIndex: 1250,
            display: "grid",
            placeItems: "center",
            bgcolor: "#000",
            color: "#fff",
            animation: `roleSwitch ${TOTAL_MS}ms ease-in-out forwards`,
            "@keyframes roleSwitch": {
              "0%": { opacity: 0 },
              [`${Math.round((FADE_IN_MS / TOTAL_MS) * 100)}%`]: { opacity: 1 },
              "65%": { opacity: 1 },
              "100%": { opacity: 0 },
            },
          }}
        >
          <Typography sx={{ fontSize: 22, fontWeight: 500 }}>Switching to the {roleCopy[switchingTo].label} view…</Typography>
        </Box>
      )}
    </>
  );
}
