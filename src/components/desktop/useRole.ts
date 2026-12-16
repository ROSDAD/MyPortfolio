"use client";
import { useSyncExternalStore } from "react";
import { isRole, ROLE_STORAGE_KEY, type Role } from "@/lib/roles";
import { sendVisit } from "@/lib/visits";

// The role lives on <html data-role> (set before paint by roleBootScript) and in
// localStorage. This tiny store keeps React in sync with both.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readRole(): Role | null {
  const r = document.documentElement.dataset.role;
  return isRole(r) ? r : null;
}

/** The visitor's role, or null before they pick one (and during server rendering). */
export function useRole(): Role | null {
  return useSyncExternalStore(subscribe, readRole, () => null);
}

export function setRole(role: Role) {
  const root = document.documentElement;
  root.dataset.role = role;
  delete root.dataset.firstVisit;
  delete root.dataset.locked;
  delete root.dataset.phoneLock;
  try {
    localStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch {
    // Storage blocked: the role still applies for this visit.
  }
  listeners.forEach((l) => l());
  sendVisit("view", role);
}

export const isFirstVisit = () => document.documentElement.dataset.firstVisit !== undefined;

/** True when this page load should start at the lock screen (desktop width). */
export const isLockedAtLoad = () => document.documentElement.dataset.locked !== undefined;

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const readPhoneLocked = () => document.documentElement.dataset.phoneLock !== undefined;

/** True while the phone lock screen is up (from page load, or after "Switch view"). */
export function usePhoneLocked(): boolean {
  return useSyncExternalStore(subscribe, readPhoneLocked, () => false);
}

/** Back to the phone lock screen, to pick a view again. setRole unlocks it. */
export function lockPhone() {
  document.documentElement.dataset.phoneLock = "";
  listeners.forEach((l) => l());
}
