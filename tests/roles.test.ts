import { describe, expect, it } from "vitest";
import { isRole, ROLE_STORAGE_KEY, roleBootScript, roleCopy, ROLES } from "@/lib/roles";

/** Runs roleBootScript against a fake browser and returns <html>'s dataset. */
function boot({ stored, wide = true, storageThrows = false }: { stored?: string; wide?: boolean; storageThrows?: boolean }) {
  const dataset: Record<string, string> = {};
  const localStorage = {
    getItem: (k: string) => {
      if (storageThrows) throw new Error("blocked");
      return k === ROLE_STORAGE_KEY ? (stored ?? null) : null;
    },
  };
  const matchMedia = (q: string) => ({ matches: q === "(min-width: 900px)" && wide });
  const window = { matchMedia };
  const document = { documentElement: { dataset } };
  new Function("document", "localStorage", "window", "matchMedia", roleBootScript)(document, localStorage, window, matchMedia);
  return dataset;
}

describe("roles", () => {
  it("has copy for every role", () => {
    for (const r of ROLES) expect(roleCopy[r].label).toBeTruthy();
    expect(isRole("recruiter")).toBe(true);
    expect(isRole("engineer")).toBe(false);
  });

  it("returning visitor: applies the saved role and starts locked, without the boot", () => {
    expect(boot({ stored: "recruiter" })).toEqual({ role: "recruiter", locked: "" });
    expect(boot({ stored: "explorer" })).toEqual({ role: "explorer", locked: "" });
  });

  it("first visit on a desktop-width screen: locked, with the boot first", () => {
    expect(boot({})).toEqual({ locked: "", firstVisit: "" });
  });

  it("phone: the phone lock screen instead, never the desktop lock or boot; role still applied", () => {
    expect(boot({ wide: false })).toEqual({ phoneLock: "" });
    expect(boot({ wide: false, stored: "recruiter" })).toEqual({ role: "recruiter", phoneLock: "" });
  });

  it("ignores junk in storage and survives blocked storage", () => {
    expect(boot({ stored: "admin" })).toEqual({ locked: "", firstVisit: "" });
    expect(boot({ storageThrows: true })).toEqual({ locked: "", firstVisit: "" });
  });
});
