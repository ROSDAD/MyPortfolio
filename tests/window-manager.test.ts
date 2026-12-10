import { describe, expect, it } from "vitest";
import {
  focusedWindow,
  initialWindowState,
  windowReducer,
  type WindowCommand,
  type WindowManagerState,
} from "@/lib/window-manager";

const run = (...cmds: WindowCommand[]): WindowManagerState => cmds.reduce(windowReducer, initialWindowState);

describe("window manager", () => {
  it("opens a window in front", () => {
    const s = run({ type: "open", id: "projects" }, { type: "open", id: "skills" });
    expect(s.windows.map((w) => w.id)).toEqual(["projects", "skills"]);
    expect(focusedWindow(s)?.id).toBe("skills");
  });

  it("re-opening an open window brings it to front instead of duplicating it", () => {
    const s = run({ type: "open", id: "projects" }, { type: "open", id: "skills" }, { type: "open", id: "projects" });
    expect(s.windows).toHaveLength(2);
    expect(focusedWindow(s)?.id).toBe("projects");
  });

  it("applies a filter and highlight on open, and clears them on a plain re-open", () => {
    let s = run({ type: "open", id: "projects", filter: { tag: "Django" }, highlight: "deppy" });
    expect(s.windows[0]).toMatchObject({ filter: { tag: "Django" }, highlight: "deppy" });
    s = windowReducer(s, { type: "open", id: "projects" });
    expect(s.windows[0]?.filter).toBeUndefined();
    expect(s.windows[0]?.highlight).toBeUndefined();
  });

  it("minimized windows are never focused", () => {
    const s = run({ type: "open", id: "projects" }, { type: "open", id: "skills" }, { type: "minimize", id: "skills" });
    expect(focusedWindow(s)?.id).toBe("projects");
  });

  it("taskbar click minimizes the active window and restores an inactive one", () => {
    let s = run({ type: "open", id: "projects" }, { type: "taskbarClick", id: "projects" });
    expect(s.windows[0]?.minimized).toBe(true);
    s = windowReducer(s, { type: "taskbarClick", id: "projects" });
    expect(s.windows[0]?.minimized).toBe(false);
    expect(focusedWindow(s)?.id).toBe("projects");
  });

  it("toggles maximize and focuses the window", () => {
    const s = run({ type: "open", id: "projects" }, { type: "open", id: "skills" }, { type: "toggleMaximize", id: "projects" });
    expect(s.windows.find((w) => w.id === "projects")?.maximized).toBe(true);
    expect(focusedWindow(s)?.id).toBe("projects");
  });

  it("closing the last window resets the cascade slot", () => {
    const s = run({ type: "open", id: "projects" }, { type: "open", id: "skills" }, { type: "close", id: "projects" }, { type: "close", id: "skills" });
    expect(s.windows).toHaveLength(0);
    expect(s.nextSlot).toBe(0);
  });

  it("commands for windows that are not open are no-ops", () => {
    const s = run({ type: "focus", id: "projects" }, { type: "toggleMaximize", id: "projects" }, { type: "taskbarClick", id: "projects" });
    expect(s).toEqual(initialWindowState);
  });
});
