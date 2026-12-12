import { describe, expect, it } from "vitest";
import { isRole, ROLE_STORAGE_KEY, roleBootScript, roleCopy, ROLES } from "@/lib/roles";

type Click = (e: { target: { closest: (sel: string) => { getAttribute: (n: string) => string } | null } }) => void;

/** Runs roleBootScript against a fake browser; returns <html>'s dataset and what it stored or listened for. */
function run({
  stored,
  wide = true,
  storageThrows = false,
  touch = 0,
  portrait = false,
}: {
  stored?: string;
  wide?: boolean;
  storageThrows?: boolean;
  touch?: number;
  portrait?: boolean;
}) {
  const dataset: Record<string, string> = {};
  const saved: Record<string, string> = {};
  let onClick: Click | null = null;
  const localStorage = {
    getItem: (k: string) => {
      if (storageThrows) throw new Error("blocked");
      return k === ROLE_STORAGE_KEY ? (stored ?? null) : null;
    },
    setItem: (k: string, v: string) => {
      saved[k] = v;
    },
  };
  const matchMedia = (q: string) => ({
    matches: (q === "(min-width: 900px)" && wide) || (q === "(orientation: portrait)" && portrait),
  });
  const window = { matchMedia };
  const navigator = { maxTouchPoints: touch };
  const document = {
    documentElement: { dataset },
    addEventListener: (type: string, fn: Click) => {
      if (type === "click") onClick = fn;
    },
  };
  new Function("document", "localStorage", "window", "matchMedia", "navigator", roleBootScript)(
    document,
    localStorage,
    window,
    matchMedia,
    navigator,
  );
  /** A click on an element whose nearest [data-unlock] ancestor has this value (null: none). */
  const click = (unlock: string | null) =>
    onClick?.({ target: { closest: () => (unlock === null ? null : { getAttribute: () => unlock }) } });
  return { dataset, saved, click, listens: onClick !== null };
}

const boot = (opts: Parameters<typeof run>[0]) => run(opts).dataset;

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

  it("touch screen: the phone layout when held upright at any width, the desktop on its side", () => {
    expect(boot({ touch: 5, portrait: true })).toEqual({ touch: "", phoneLock: "" });
    expect(boot({ touch: 5, portrait: true, stored: "explorer" })).toEqual({ role: "explorer", touch: "", phoneLock: "" });
    expect(boot({ touch: 5 })).toEqual({ touch: "", locked: "", firstVisit: "" });
    // A tall window on a computer without touch stays the desktop.
    expect(boot({ portrait: true })).toEqual({ locked: "", firstVisit: "" });
  });

  it("phone: a view button unlocks before React takes over, and only then", () => {
    const phone = run({ wide: false });
    phone.click(null);
    phone.click("admin");
    expect(phone.dataset).toEqual({ phoneLock: "" });
    phone.click("recruiter");
    expect(phone.dataset).toEqual({ role: "recruiter" });
    expect(phone.saved).toEqual({ [ROLE_STORAGE_KEY]: "recruiter" });

    const ready = run({ wide: false });
    ready.dataset.phoneReady = "";
    ready.click("explorer");
    expect(ready.dataset).toEqual({ phoneLock: "", phoneReady: "" });

    expect(run({}).listens).toBe(false);
  });

  it("ignores junk in storage and survives blocked storage", () => {
    expect(boot({ stored: "admin" })).toEqual({ locked: "", firstVisit: "" });
    expect(boot({ storageThrows: true })).toEqual({ locked: "", firstVisit: "" });
  });
});
