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

  it("returning visitor: applies the saved role and skips the boot", () => {
    expect(boot({ stored: "recruiter" })).toEqual({ role: "recruiter" });
    expect(boot({ stored: "explorer" })).toEqual({ role: "explorer" });
  });

  it("first visit on a desktop-width screen: flags the boot screen", () => {
    expect(boot({})).toEqual({ firstVisit: "" });
  });

  it("first visit on a phone: no boot (the mobile layout has none)", () => {
    expect(boot({ wide: false })).toEqual({});
  });

  it("ignores junk in storage and survives blocked storage", () => {
    expect(boot({ stored: "admin" })).toEqual({ firstVisit: "" });
    expect(boot({ storageThrows: true })).toEqual({ firstVisit: "" });
  });
});
