"use client";
import { useEffect } from "react";
import { isRole } from "@/lib/roles";
import { isPhoneLayout, sendVisit } from "@/lib/visits";

/**
 * Counts this page load for Roshan's daily digest. View choices are counted in
 * setRole, except a phone tap on the lock screen before the page finished loading,
 * which roleBootScript handles on its own: that one is caught here.
 */
/** Once per page load, even when React runs effects twice (development). */
let counted = false;

export function VisitTracker() {
  useEffect(() => {
    if (counted) return;
    counted = true;
    sendVisit("load");
    const root = document.documentElement;
    const role = root.dataset.role;
    if (isPhoneLayout() && root.dataset.phoneLock === undefined && isRole(role)) sendVisit("view", role);
  }, []);
  return null;
}
