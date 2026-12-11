"use client";
import { useEffect, useState } from "react";

/** Current time, updated every `intervalMs`. Null until mounted, so server and client HTML match. */
export function useNow(intervalMs = 15_000): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export const formatTime = (d: Date) => d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
/** 24-hour "HH:mm", e.g. 18:05. */
export const formatTime24 = (d: Date) =>
  d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const formatShortDate = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "numeric", year: "numeric" });
export const formatLongDate = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
