// Central window manager: the single owner of which windows are open, their
// stacking order and their filter/highlight. Pure functions so it can be unit
// tested and driven by anything: desktop icons, the taskbar, and Copilot.
import type { AppId } from "./apps";

export interface ProjectFilter {
  tag: string;
}

export interface WindowState {
  id: AppId;
  minimized: boolean;
  maximized: boolean;
  /** Higher is in front. */
  z: number;
  /** Order the window was opened in, used to cascade new windows. */
  slot: number;
  filter?: ProjectFilter;
  /** Id of an item inside the window to scroll to and outline (a project, skill, job...). */
  highlight?: string;
}

export interface WindowManagerState {
  windows: WindowState[];
  nextZ: number;
  nextSlot: number;
}

export type WindowCommand =
  | { type: "open"; id: AppId; filter?: ProjectFilter; highlight?: string }
  | { type: "close"; id: AppId }
  | { type: "minimize"; id: AppId }
  | { type: "toggleMaximize"; id: AppId }
  | { type: "focus"; id: AppId }
  | { type: "taskbarClick"; id: AppId }
  | { type: "setFilter"; id: AppId; filter?: ProjectFilter }
  | { type: "closeAll" };

export const initialWindowState: WindowManagerState = { windows: [], nextZ: 1, nextSlot: 0 };

/** The window in front that is not minimized, or undefined. */
export function focusedWindow(state: WindowManagerState): WindowState | undefined {
  return state.windows
    .filter((w) => !w.minimized)
    .reduce<WindowState | undefined>((top, w) => (!top || w.z > top.z ? w : top), undefined);
}

export function isOpen(state: WindowManagerState, id: AppId): boolean {
  return state.windows.some((w) => w.id === id);
}

function update(state: WindowManagerState, id: AppId, patch: (w: WindowState) => WindowState): WindowManagerState {
  return { ...state, windows: state.windows.map((w) => (w.id === id ? patch(w) : w)) };
}

function bringToFront(state: WindowManagerState, id: AppId, patch: Partial<WindowState> = {}): WindowManagerState {
  const z = state.nextZ;
  return { ...update(state, id, (w) => ({ ...w, ...patch, minimized: false, z })), nextZ: z + 1 };
}

export function windowReducer(state: WindowManagerState, cmd: WindowCommand): WindowManagerState {
  switch (cmd.type) {
    case "open": {
      if (isOpen(state, cmd.id)) {
        // Re-opening applies the new filter/highlight; with none given they are cleared.
        return bringToFront(state, cmd.id, { filter: cmd.filter, highlight: cmd.highlight });
      }
      const win: WindowState = {
        id: cmd.id,
        minimized: false,
        maximized: false,
        z: state.nextZ,
        slot: state.nextSlot,
        filter: cmd.filter,
        highlight: cmd.highlight,
      };
      return { windows: [...state.windows, win], nextZ: state.nextZ + 1, nextSlot: state.nextSlot + 1 };
    }
    case "close": {
      const windows = state.windows.filter((w) => w.id !== cmd.id);
      return { ...state, windows, nextSlot: windows.length === 0 ? 0 : state.nextSlot };
    }
    case "minimize":
      return update(state, cmd.id, (w) => ({ ...w, minimized: true }));
    case "toggleMaximize":
      return isOpen(state, cmd.id) ? bringToFront(update(state, cmd.id, (w) => ({ ...w, maximized: !w.maximized })), cmd.id) : state;
    case "focus": {
      if (!isOpen(state, cmd.id) || focusedWindow(state)?.id === cmd.id) return state;
      return bringToFront(state, cmd.id);
    }
    case "taskbarClick": {
      if (!isOpen(state, cmd.id)) return state;
      // Like Windows: clicking the active window's taskbar button minimizes it.
      if (focusedWindow(state)?.id === cmd.id) return update(state, cmd.id, (w) => ({ ...w, minimized: true }));
      return bringToFront(state, cmd.id);
    }
    case "setFilter":
      return update(state, cmd.id, (w) => ({ ...w, filter: cmd.filter }));
    case "closeAll":
      return initialWindowState;
  }
}
