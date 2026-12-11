"use client";
import { useRef, type PointerEvent } from "react";

export interface Point {
  x: number;
  y: number;
}

/** Movement below this many pixels counts as a click, not a drag. */
const DRAG_THRESHOLD = 4;

/**
 * Pointer-based dragging (mouse, pen and touch) without a library.
 * `onMove` receives the new top-left position; `wasDragged()` lets click
 * handlers ignore the click that ends a drag.
 */
export function usePointerDrag(getPosition: () => Point, onMove: (p: Point) => void) {
  const start = useRef<{ pointer: Point; origin: Point } | null>(null);
  const dragged = useRef(false);

  function onPointerDown(e: PointerEvent<HTMLElement>) {
    if (e.button !== 0) return;
    // Let buttons inside a drag handle (window controls) work normally.
    const control = (e.target as HTMLElement).closest("button, a, input, textarea");
    if (control && control !== e.currentTarget) return;
    start.current = { pointer: { x: e.clientX, y: e.clientY }, origin: getPosition() };
    dragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLElement>) {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.pointer.x;
    const dy = e.clientY - s.pointer.y;
    if (!dragged.current && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    dragged.current = true;
    onMove({ x: s.origin.x + dx, y: s.origin.y + dy });
  }

  function onPointerUp(e: PointerEvent<HTMLElement>) {
    if (!start.current) return;
    start.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }

  return {
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
    wasDragged: () => dragged.current,
  };
}
