"use client";
import { Box, ButtonBase, Divider, Stack, Typography } from "@mui/material";
import dynamic from "next/dynamic";
import { useState } from "react";
import { taskbarLinks, windowApps } from "@/lib/apps";
import { asset } from "@/lib/asset";
import { focusedWindow } from "@/lib/window-manager";
import { tokens } from "@/theme/theme";
const StartMenu = dynamic(() => import("./StartMenu").then((m) => m.StartMenu), { ssr: false });
import { formatShortDate, formatTime, useNow } from "./useNow";
import { useWindowManager } from "./WindowManager";

const buttonSx = {
  width: 44,
  height: 40,
  borderRadius: 1,
  position: "relative",
  "&:hover, &.Mui-focusVisible": { bgcolor: "rgba(255,255,255,0.18)" },
} as const;

interface CopilotButton {
  open: boolean;
  onToggle: () => void;
  /** The one-time hint to show next to the button, or null. */
  nudge: string | null;
  /** Pulse the button and show a red "1" (on every page load, until the visitor opens it). */
  attention: boolean;
  onDismissNudge: () => void;
}

// A soft ring that grows and fades behind the assistant's icon; a still glow with reduced motion.
const pulseSx = {
  position: "absolute",
  inset: 4,
  borderRadius: "50%",
  background: "radial-gradient(circle, rgba(80,150,255,0.55) 0%, rgba(200,80,220,0.35) 55%, transparent 70%)",
  animation: "assistantPulse 2.2s ease-out infinite",
  "@keyframes assistantPulse": {
    "0%": { transform: "scale(0.7)", opacity: 0.9 },
    "70%": { transform: "scale(1.5)", opacity: 0 },
    "100%": { transform: "scale(1.5)", opacity: 0 },
  },
  "@media (prefers-reduced-motion: reduce)": { animation: "none", transform: "scale(1.1)", opacity: 0.6 },
} as const;

/** A red notification count, as on the phone's dock icon. */
const badgeSx = {
  position: "absolute",
  top: -1,
  right: -3,
  minWidth: 16,
  height: 16,
  px: "3px",
  borderRadius: 999,
  display: "grid",
  placeItems: "center",
  fontSize: 10,
  fontWeight: 700,
  lineHeight: 1,
  color: "#fff",
  bgcolor: "#e81123",
  border: "1.5px solid rgba(255,255,255,0.9)",
  boxShadow: "0 1px 4px rgba(0,0,0,0.35)",
} as const;

export function Taskbar({ onLock, copilot }: { onLock: () => void; copilot?: CopilotButton }) {
  const { state, dispatch } = useWindowManager();
  const [startAnchor, setStartAnchor] = useState<HTMLElement | null>(null);
  const focusedId = focusedWindow(state)?.id;
  const now = useNow();

  return (
    <Box
      component="footer"
      sx={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        height: tokens.taskbarHeight,
        zIndex: 1200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "rgba(229,229,229,0.6)",
        backdropFilter: "blur(8px)",
      }}
    >
      <Stack direction="row" component="nav" aria-label="Taskbar" sx={{ alignItems: "center", gap: 0.5 }}>
        <ButtonBase
          aria-label="Start"
          aria-haspopup="true"
          aria-expanded={Boolean(startAnchor)}
          onClick={(e) => setStartAnchor(e.currentTarget)}
          sx={buttonSx}
        >
          <img src={asset("/icons/system/windows.webp")} alt="" width={30} height={30} />
        </ButtonBase>

        {copilot && (
          <Box sx={{ position: "relative" }}>
            <ButtonBase
              aria-label={copilot.attention && !copilot.open ? "Roshan's Assistant, new" : "Roshan's Assistant"}
              aria-expanded={copilot.open}
              onClick={copilot.onToggle}
              sx={{ ...buttonSx, bgcolor: copilot.open ? "rgba(255,255,255,0.3)" : undefined }}
            >
              {copilot.attention && !copilot.open && <Box component="span" aria-hidden="true" sx={pulseSx} />}
              <img src={asset("/icons/system/microsoft-copilot.svg")} alt="" width={26} height={26} style={{ position: "relative" }} />
              {copilot.attention && !copilot.open && (
                <Box component="span" aria-hidden="true" sx={badgeSx}>
                  1
                </Box>
              )}
            </ButtonBase>
            {copilot.nudge && !copilot.open && (
              <Box
                role="status"
                sx={{
                  animation: "nudgeIn 420ms cubic-bezier(.2,1.4,.4,1) both",
                  "@keyframes nudgeIn": {
                    from: { opacity: 0, transform: "translate(-50%, 10px) scale(0.9)" },
                    to: { opacity: 1, transform: "translate(-50%, 0) scale(1)" },
                  },
                  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                  position: "absolute",
                  bottom: "calc(100% + 12px)",
                  left: "50%",
                  transform: "translateX(-50%)",
                  display: "flex",
                  alignItems: "center",
                  gap: 0.5,
                  pl: 1.75,
                  pr: 0.5,
                  py: 0.5,
                  whiteSpace: "nowrap",
                  borderRadius: 2,
                  bgcolor: tokens.windowsBlue,
                  color: "#fff",
                  fontSize: 14,
                  boxShadow: "0 6px 20px rgba(0,0,0,0.35)",
                  "&::after": {
                    content: '""',
                    position: "absolute",
                    top: "100%",
                    left: "50%",
                    ml: "-6px",
                    border: "6px solid transparent",
                    borderTopColor: tokens.windowsBlue,
                  },
                }}
              >
                <ButtonBase onClick={copilot.onToggle} sx={{ fontSize: 14, fontFamily: "inherit" }}>
                  {copilot.nudge}
                </ButtonBase>
                <ButtonBase aria-label="Dismiss" onClick={copilot.onDismissNudge} sx={{ px: 0.75, fontSize: 16, lineHeight: 1 }}>
                  ×
                </ButtonBase>
              </Box>
            )}
          </Box>
        )}

        {state.windows.map((w) => {
          const app = windowApps[w.id];
          const active = w.id === focusedId;
          return (
            <ButtonBase
              key={w.id}
              aria-label={`${app.title}${w.minimized ? " (minimized)" : ""}`}
              aria-pressed={active}
              onClick={() => dispatch({ type: "taskbarClick", id: w.id })}
              sx={{ ...buttonSx, bgcolor: active ? "rgba(255,255,255,0.3)" : undefined }}
            >
              <img src={asset(app.icon)} alt="" width={24} height={24} />
              <Box
                component="span"
                sx={{
                  position: "absolute",
                  bottom: 2,
                  height: 3,
                  width: active ? 16 : 6,
                  borderRadius: 2,
                  bgcolor: tokens.windowsBlue,
                  transition: "width 150ms",
                }}
              />
            </ButtonBase>
          );
        })}

        {state.windows.length > 0 && <Divider orientation="vertical" flexItem sx={{ mx: 0.5, my: 1, borderColor: "rgba(0,0,0,0.25)" }} />}

        {taskbarLinks.map((l) => (
          <ButtonBase
            key={l.id}
            component="a"
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${l.title} (opens in a new tab)`}
            sx={buttonSx}
          >
            <img src={asset(l.icon)} alt="" width={24} height={24} />
          </ButtonBase>
        ))}
      </Stack>

      <Box sx={{ position: "absolute", right: 16, textAlign: "right", color: "#111", display: { xs: "none", lg: "block" } }}>
        <Typography variant="caption" component="p" sx={{ lineHeight: 1.3 }} suppressHydrationWarning>
          {now ? formatTime(now) : ""}
        </Typography>
        <Typography variant="caption" component="p" sx={{ lineHeight: 1.3 }} suppressHydrationWarning>
          {now ? formatShortDate(now) : ""}
        </Typography>
      </Box>

      {startAnchor && <StartMenu anchorEl={startAnchor} onClose={() => setStartAnchor(null)} onLock={onLock} />}
    </Box>
  );
}
