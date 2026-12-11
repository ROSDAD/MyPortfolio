"use client";
import { ButtonBase, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { desktopApps, type LinkApp, type WindowApp } from "@/lib/apps";
import { asset } from "@/lib/asset";
import { tokens } from "@/theme/theme";
import { useWindowManager } from "./WindowManager";
import { usePointerDrag, type Point } from "./usePointerDrag";
import { useViewportResize } from "./useViewportResize";

const CELL_W = 88;
const CELL_H = 100;
const MARGIN = 16;

/** Fill columns top to bottom, like Windows. Server render assumes one tall column. */
function gridLayout(height: number): Point[] {
  const rows = Math.max(1, Math.floor((height - tokens.taskbarHeight - MARGIN) / CELL_H));
  return desktopApps.map((_, i) => ({ x: MARGIN + Math.floor(i / rows) * CELL_W, y: MARGIN + (i % rows) * CELL_H }));
}

function DesktopIcon({
  app,
  position,
  onMove,
}: {
  app: WindowApp | LinkApp;
  position: Point;
  onMove: (p: Point) => void;
}) {
  const { dispatch } = useWindowManager();
  const drag = usePointerDrag(() => position, onMove);

  const common = {
    ...drag.handlers,
    sx: {
      position: "absolute",
      left: position.x,
      top: position.y,
      width: CELL_W - 8,
      py: 1,
      flexDirection: "column",
      gap: 0.75,
      borderRadius: 1,
      color: "#fff",
      touchAction: "none",
      "&:hover, &.Mui-focusVisible": { bgcolor: "rgba(255,255,255,0.15)" },
    },
  } as const;

  const content = (
    <>
      <img src={asset(app.icon)} alt="" width={36} height={36} draggable={false} />
      <Typography variant="caption" sx={{ textAlign: "center", lineHeight: 1.2, textShadow: "0 1px 3px rgba(0,0,0,0.9)" }}>
        {app.title}
      </Typography>
    </>
  );

  if (app.kind === "link") {
    return (
      <ButtonBase
        component="a"
        href={app.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${app.title} (opens in a new tab)`}
        onClick={(e) => drag.wasDragged() && e.preventDefault()}
        {...common}
      >
        {content}
      </ButtonBase>
    );
  }
  return (
    <ButtonBase
      aria-label={`Open ${app.title}`}
      onClick={() => !drag.wasDragged() && dispatch({ type: "open", id: app.id })}
      {...common}
    >
      {content}
    </ButtonBase>
  );
}

/** Keep a whole icon (image and label) on screen and above the taskbar. */
function clampIcon(p: Point): Point {
  return {
    x: Math.min(Math.max(p.x, 0), window.innerWidth - CELL_W),
    y: Math.min(Math.max(p.y, 0), window.innerHeight - tokens.taskbarHeight - CELL_H),
  };
}

export function DesktopIcons() {
  const [positions, setPositions] = useState<Point[]>(() => gridLayout(10_000));
  // Icons the visitor dragged keep their spot; the rest re-flow when the screen changes.
  const moved = useRef<Set<number>>(new Set());

  const relayout = () => {
    const grid = gridLayout(window.innerHeight);
    setPositions((old) => grid.map((g, i) => (moved.current.has(i) && old[i] ? clampIcon(old[i]) : g)));
  };

  useEffect(() => {
    // Lay out for the real screen height (client only, after hydration).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPositions(gridLayout(window.innerHeight));
  }, []);

  // Rotating a tablet or resizing the browser must not push icons under the taskbar.
  useViewportResize(relayout);

  return (
    <nav aria-label="Desktop">
      {desktopApps.map((app, i) => (
        <DesktopIcon
          key={app.id}
          app={app}
          position={positions[i] ?? { x: MARGIN, y: MARGIN }}
          onMove={(p) => {
            moved.current.add(i);
            setPositions((old) => old.map((q, j) => (j === i ? clampIcon(p) : q)));
          }}
        />
      ))}
    </nav>
  );
}
