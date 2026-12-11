"use client";
import { useEffect, useRef } from "react";

/**
 * Calls `onResize` (at most once per frame) when the visible area changes:
 * window resize, tablet rotation, or Safari showing/hiding its toolbars.
 */
export function useViewportResize(onResize: () => void) {
  const latest = useRef(onResize);
  useEffect(() => {
    latest.current = onResize;
  });

  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => latest.current());
    };
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, []);
}
