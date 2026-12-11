import { describe, expect, it } from "vitest";
import { WINDOW_APP_IDS } from "@/lib/apps";
import { profile } from "@/lib/content";
import { isPhoneApp, phoneDock, phoneGrid, phoneTarget, phoneTime } from "@/lib/phone";
import { phoneWidgetLine, ROLES } from "@/lib/roles";

describe("phone layout", () => {
  it("every section is reachable from the home screen or the dock", () => {
    const ids = [...phoneGrid, ...phoneDock].filter((a) => a.kind === "window").map((a) => a.id);
    expect(new Set(ids)).toEqual(new Set(WINDOW_APP_IDS));
  });

  it("no app is both on the home screen and in the dock", () => {
    const grid = new Set(phoneGrid.map((a) => a.id));
    expect(phoneDock.filter((a) => grid.has(a.id))).toEqual([]);
  });

  it("knows which hashes are apps", () => {
    expect(isPhoneApp("projects")).toBe(true);
    expect(isPhoneApp("assistant")).toBe(true);
    expect(isPhoneApp("admin")).toBe(false);
    expect(isPhoneApp("")).toBe(false);
  });

  it("turns allowed actions into phone apps", () => {
    expect(phoneTarget({ type: "open_app", app: "skills" })).toEqual({ open: { app: "skills" } });
    expect(phoneTarget({ type: "filter_projects", tag: "Python" })).toEqual({ open: { app: "projects", filterTag: "Python" } });
    expect(phoneTarget({ type: "open_evidence", kind: "project", id: "deppy" })).toEqual({ open: { app: "projects", highlight: "deppy" } });
    expect(phoneTarget({ type: "open_resume" })).toEqual({ url: profile.resume.url });
  });

  it("refuses anything off the allowlist", () => {
    expect(phoneTarget({ type: "open_app", app: "assistant" })).toBeNull();
    expect(phoneTarget({ type: "open_url", url: "https://example.com" })).toBeNull();
    expect(phoneTarget({ type: "open_evidence", kind: "project", id: "nope" })).toBeNull();
    expect(phoneTarget("open_app")).toBeNull();
  });

  it("shows the clock without AM/PM", () => {
    const d = new Date(2026, 11, 11, 21, 41);
    expect(phoneTime(d, "en-US")).toBe("9:41");
    expect(phoneTime(d, "en-GB")).toBe("21:41");
  });

  it("has a widget line for every view", () => {
    for (const r of ROLES) expect(phoneWidgetLine[r].length).toBeGreaterThan(0);
  });
});
