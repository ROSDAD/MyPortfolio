"use client";
import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from "react";
import { parseDesktopAction, resolveDesktopAction } from "@/lib/desktop-actions";
import { initialWindowState, windowReducer, type WindowCommand, type WindowManagerState } from "@/lib/window-manager";

interface WindowManagerApi {
  state: WindowManagerState;
  dispatch: (cmd: WindowCommand) => void;
  /**
   * Runs an untrusted desktop action (Copilot's entry point). Returns false and
   * does nothing if the action is not on the allowlist.
   */
  run: (action: unknown) => boolean;
}

const WindowManagerContext = createContext<WindowManagerApi | null>(null);

export function WindowManagerProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(windowReducer, initialWindowState);

  const run = useCallback((input: unknown) => {
    const action = parseDesktopAction(input);
    if (!action) return false;
    const { commands, openUrl } = resolveDesktopAction(action);
    commands.forEach(dispatch);
    if (openUrl) window.open(openUrl, "_blank", "noopener,noreferrer");
    return true;
  }, []);

  const api = useMemo(() => ({ state, dispatch, run }), [state, run]);
  return <WindowManagerContext.Provider value={api}>{children}</WindowManagerContext.Provider>;
}

/** The window manager on the desktop; null in the mobile layout, which has no windows. */
export function useOptionalWindowManager(): WindowManagerApi | null {
  return useContext(WindowManagerContext);
}

export function useWindowManager(): WindowManagerApi {
  const ctx = useContext(WindowManagerContext);
  if (!ctx) throw new Error("useWindowManager must be used inside <WindowManagerProvider>");
  return ctx;
}
