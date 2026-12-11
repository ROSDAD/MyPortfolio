"use client";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { Box, ButtonBase, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/asset";
import { profile } from "@/lib/content";
import { phoneTime } from "@/lib/phone";
import { phoneLockNote, ROLES, roleCopy, type Role } from "@/lib/roles";
import { ProfileAvatar } from "@/components/desktop/ProfileAvatar";
import { formatLongDate, useNow } from "@/components/desktop/useNow";
import { prefersReducedMotion, setRole, usePhoneLocked, useRole } from "@/components/desktop/useRole";

const UNLOCK_MS = 380;

const glass = {
  bgcolor: "rgba(30,30,30,0.45)",
  backdropFilter: "blur(20px) saturate(160%)",
  WebkitBackdropFilter: "blur(20px) saturate(160%)",
  border: "1px solid rgba(255,255,255,0.18)",
} as const;

/**
 * The phone's lock screen and role picker. It is in the server HTML and shown by
 * CSS while <html data-phone-lock> is set (globals.css), so it is there from the
 * first paint on every phone visit. Picking a view slides it up and away.
 */
export function PhoneLockScreen() {
  const locked = usePhoneLocked();
  const current = useRole();
  const now = useNow();
  const [unlocking, setUnlocking] = useState(false);
  const firstButton = useRef<HTMLButtonElement>(null);

  // From here on React handles the view buttons (with the slide-away); until now the
  // boot script did (roles.ts), so a tap during page load was never lost.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.phoneReady = "";
    return () => {
      delete root.dataset.phoneReady;
    };
  }, []);

  useEffect(() => {
    if (locked) firstButton.current?.focus();
  }, [locked]);

  const pick = (role: Role) => {
    if (unlocking) return;
    if (prefersReducedMotion()) return setRole(role);
    setUnlocking(true);
    window.setTimeout(() => {
      setRole(role);
      setUnlocking(false);
    }, UNLOCK_MS);
  };

  return (
    <Box
      className="phone-lock"
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-lock-title"
      aria-describedby="phone-lock-note"
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 1300,
        flexDirection: "column",
        alignItems: "center",
        px: 2.5,
        pt: "max(28px, env(safe-area-inset-top))",
        pb: "max(14px, env(safe-area-inset-bottom))",
        color: "#fff",
        backgroundColor: "#0b1020",
        backgroundImage: `linear-gradient(rgba(0,0,0,0.15), rgba(0,0,0,0.5)), url("${asset("/images/lockscreen.webp")}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        textShadow: "0 1px 6px rgba(0,0,0,0.35)",
        transform: unlocking ? "translateY(-100%)" : "none",
        opacity: unlocking ? 0.6 : 1,
        transition: `transform ${UNLOCK_MS}ms cubic-bezier(0.4, 0, 0.2, 1), opacity ${UNLOCK_MS}ms`,
        overflowY: "auto",
      }}
    >
      <LockOutlinedIcon sx={{ fontSize: 22, opacity: 0.9 }} />
      <Typography sx={{ mt: 1, fontSize: 18, fontWeight: 600 }} suppressHydrationWarning>
        {now ? formatLongDate(now) : " "}
      </Typography>
      <Typography sx={{ fontSize: 88, fontWeight: 700, lineHeight: 1, letterSpacing: -2 }} suppressHydrationWarning>
        {now ? phoneTime(now) : " "}
      </Typography>

      <Box sx={{ flex: 1, minHeight: 24 }} />

      <Box sx={{ width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: 1.25 }}>
        {/* Styled as a notification from Roshan. */}
        <Box sx={{ ...glass, borderRadius: "22px", p: 1.75, display: "flex", gap: 1.5, alignItems: "flex-start", textShadow: "none" }}>
          <ProfileAvatar size={42} />
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
              <Typography id="phone-lock-title" component="p" sx={{ fontSize: 15, fontWeight: 700 }}>
                {profile.name}
              </Typography>
              <Typography sx={{ fontSize: 13, opacity: 0.7 }}>now</Typography>
            </Box>
            <Typography id="phone-lock-note" sx={{ fontSize: 14.5, lineHeight: 1.35, opacity: 0.95 }}>
              {phoneLockNote}
            </Typography>
          </Box>
        </Box>

        <Box role="group" aria-label="Choose your view" sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
          {ROLES.map((role, i) => (
            <ButtonBase
              key={role}
              ref={i === 0 ? firstButton : undefined}
              data-unlock={role}
              onClick={() => pick(role)}
              aria-describedby={`phone-lock-${role}`}
              sx={{
                ...glass,
                borderRadius: "22px",
                px: 2,
                py: 1.5,
                flexDirection: "column",
                alignItems: "flex-start",
                textAlign: "left",
                color: "#fff",
                textShadow: "none",
                borderColor: role === current ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.18)",
                transition: "transform 120ms, background-color 120ms",
                "&:active": { transform: "scale(0.98)", bgcolor: "rgba(255,255,255,0.22)" },
                "&.Mui-focusVisible": { outline: "2px solid #fff", outlineOffset: 2 },
              }}
            >
              <Typography component="span" sx={{ fontSize: 17, fontWeight: 700 }}>
                {roleCopy[role].label}
                {role === current && (
                  <Typography component="span" sx={{ fontSize: 13, fontWeight: 500, opacity: 0.75, ml: 1 }}>
                    current
                  </Typography>
                )}
              </Typography>
              <Typography component="span" id={`phone-lock-${role}`} sx={{ fontSize: 14, opacity: 0.85 }}>
                {roleCopy[role].pitch}
              </Typography>
            </ButtonBase>
          ))}
        </Box>
      </Box>

      <Typography sx={{ mt: 2, fontSize: 14, fontWeight: 500, opacity: 0.8 }}>Pick a view to unlock</Typography>
      <Box aria-hidden="true" sx={{ mt: 1, width: 134, height: 5, borderRadius: 3, bgcolor: "rgba(255,255,255,0.85)" }} />
    </Box>
  );
}
