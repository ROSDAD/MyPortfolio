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

export function Taskbar({ onLock }: { onLock: () => void }) {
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
