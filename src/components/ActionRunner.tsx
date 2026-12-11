"use client";
import { createContext, useContext } from "react";

/**
 * Runs an untrusted action (from Roshan's Assistant or a skill's evidence list).
 * The desktop opens windows; the phone opens full-screen apps. Both validate the
 * action against the allowlist in lib/desktop-actions and return false if it is
 * not on it.
 */
export type RunAction = (action: unknown) => boolean;

export const ActionRunnerContext = createContext<RunAction | null>(null);

/** The current layout's action runner, or null outside both layouts. */
export function useActionRunner(): RunAction | null {
  return useContext(ActionRunnerContext);
}
