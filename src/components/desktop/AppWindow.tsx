"use client";
import CloseIcon from "@mui/icons-material/Close";
import CropSquareIcon from "@mui/icons-material/CropSquare";
import FilterNoneIcon from "@mui/icons-material/FilterNone";
import RemoveIcon from "@mui/icons-material/Remove";
import { Box, IconButton, Stack, Typography } from "@mui/material";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { WindowApp } from "@/lib/apps";
import type { WindowState } from "@/lib/window-manager";
import { asset } from "@/lib/asset";
import { tokens } from "@/theme/theme";
import { renderSection } from "@/components/sections";
import { useWindowManager } from "./WindowManager";
import { usePointerDrag, type Point } from "./usePointerDrag";
import { useViewportResize } from "./useViewportResize";

interface Rect extends Point {
  w: number;
  h: number;
}

/** Cascade new windows so several open ones don't stack exactly on top of each other. */
function initialRect(slot: number): Rect {
  const vw = window.innerWidth;
  const vh = window.innerHeight - tokens.taskbarHeight;
  const w = Math.min(1100, vw * 0.9);
  const h = Math.min(780, vh - 32);
  const offset = (slot % 6) * 28;
  return { x: Math.max(0, (vw - w) / 2 - 60 + offset), y: Math.max(0, 12 + offset), w, h };
}

/** Keep at least part of the title bar on screen so a window can always be dragged back. */
function clamp(p: Point, w: number): Point {
  const vw = window.innerWidth;
  const vh = window.innerHeight - tokens.taskbarHeight;
  return {
    x: Math.min(Math.max(p.x, 120 - w), vw - 120),
    y: Math.min(Math.max(p.y, 0), vh - 44),
  };
}

/** After the screen shrinks (tablet rotation, resize), make the whole window fit above the taskbar again. */
function fitToViewport(r: Rect): Rect {
  const vw = window.innerWidth;
  const vh = window.innerHeight - tokens.taskbarHeight;
  const w = Math.min(r.w, vw);
  const h = Math.min(r.h, vh - 8);
  return { w, h, x: Math.min(Math.max(r.x, 0), vw - w), y: Math.min(Math.max(r.y, 0), vh - h) };
}

export function AppWindow({ app, win, zIndex }: { app: WindowApp; win: WindowState; zIndex: number }) {
  const { dispatch } = useWindowManager();
  const [rect, setRect] = useState<Rect>(() => initialRect(win.slot));
  const frameRef = useRef<HTMLDivElement>(null);
  const titleId = `window-title-${app.id}`;

  const drag = usePointerDrag(
    () => ({ x: rect.x, y: rect.y }),
    (p) => setRect((r) => ({ ...r, ...clamp(p, r.w) })),
  );

  useViewportResize(() => setRect(fitToViewport));

  // Move keyboard focus into the window when it opens or is restored, unless
  // focus is already inside it (e.g. the user clicked straight into a field).
  useEffect(() => {
    const frame = frameRef.current;
    if (!win.minimized && frame && !frame.contains(document.activeElement)) frame.focus({ preventScroll: true });
  }, [win.minimized]);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      dispatch({ type: "close", id: app.id });
    }
  }

  const geometry = win.maximized
    ? { left: 0, top: 0, width: "100vw", height: `calc(100dvh - ${tokens.taskbarHeight}px)` }
    : { left: rect.x, top: rect.y, width: rect.w, height: rect.h };

  return (
    <Box
      ref={frameRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tabIndex={-1}
      onPointerDownCapture={() => dispatch({ type: "focus", id: app.id })}
      onFocusCapture={() => dispatch({ type: "focus", id: app.id })}
      onKeyDown={onKeyDown}
      sx={{
        position: "absolute",
        ...geometry,
        zIndex,
        display: win.minimized ? "none" : "flex",
        flexDirection: "column",
        border: `1px solid ${tokens.border}`,
        borderRadius: win.maximized ? 0 : 1.5,
        overflow: "hidden",
        boxShadow: "0 18px 50px rgba(0,0,0,0.55)",
        outline: "none",
        color: "#fff",
      }}
    >
      {/* Title bar: drag handle, double-click to maximize */}
      <Stack
        direction="row"
       
       
        {...(win.maximized ? {} : drag.handlers)}
        onDoubleClick={() => dispatch({ type: "toggleMaximize", id: app.id })}
        sx={{ alignItems: "center", justifyContent: "space-between",
          height: 44,
          flexShrink: 0,
          pl: 2,
          pr: 0.5,
          bgcolor: tokens.titleBar,
          borderBottom: `1px solid ${tokens.border}`,
          cursor: win.maximized ? "default" : "move",
          touchAction: "none",
          userSelect: "none",
        }}
      >
        <Stack direction="row" sx={{ alignItems: "center", gap: 1.25 }}>
          <img src={asset(app.icon)} alt="" width={18} height={18} />
          <Typography id={titleId} component="span" variant="body2">
            {app.title}
          </Typography>
        </Stack>
        <Stack direction="row">
          <IconButton size="small" aria-label={`Minimize ${app.title}`} onClick={() => dispatch({ type: "minimize", id: app.id })}>
            <RemoveIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            aria-label={win.maximized ? `Restore ${app.title}` : `Maximize ${app.title}`}
            onClick={() => dispatch({ type: "toggleMaximize", id: app.id })}
          >
            {win.maximized ? <FilterNoneIcon sx={{ fontSize: 16 }} /> : <CropSquareIcon fontSize="small" />}
          </IconButton>
          <IconButton
            size="small"
            aria-label={`Close ${app.title}`}
            onClick={() => dispatch({ type: "close", id: app.id })}
            sx={{ "&:hover": { bgcolor: "#c42b1c" } }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Stack>

      {/* Body */}
      <Box
        sx={{
          flex: 1,
          overflowY: "auto",
          px: { xs: 2, md: 5 },
          py: 3,
          backgroundImage: `linear-gradient(rgba(18,18,18,0.72), rgba(18,18,18,0.72)), url("${asset("/images/window-bg.webp")}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <Typography component="h2" variant="h4" sx={{ color: tokens.accent, textAlign: "center", fontWeight: 600, mb: 2 }}>
          {app.title}
        </Typography>
        {renderSection(app.id, {
          highlight: win.highlight,
          filterTag: win.filter?.tag,
          onClearFilter: () => dispatch({ type: "setFilter", id: app.id }),
        })}
      </Box>
    </Box>
  );
}
