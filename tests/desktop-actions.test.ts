import { describe, expect, it } from "vitest";
import { actionLabel, parseDesktopAction, resolveDesktopAction } from "@/lib/desktop-actions";
import { profile } from "@/lib/content";

describe("desktop action allowlist", () => {
  it("accepts valid actions", () => {
    expect(parseDesktopAction({ type: "open_app", app: "experience" })).toEqual({ type: "open_app", app: "experience" });
    expect(parseDesktopAction({ type: "open_app", app: "projects", filter: { tag: " Python " } })).toEqual({
      type: "open_app",
      app: "projects",
      filter: { tag: "Python" },
    });
    expect(parseDesktopAction({ type: "highlight_skill", skill: "python" })).not.toBeNull();
    expect(parseDesktopAction({ type: "open_evidence", kind: "experience", id: "fidelity-2023" })).not.toBeNull();
    expect(parseDesktopAction({ type: "open_resume" })).toEqual({ type: "open_resume" });
  });

  it.each([
    null,
    "open_app",
    [],
    { type: "run_code", code: "alert(1)" },
    { type: "open_url", url: "https://evil.example" },
    { type: "open_app", app: "terminal" },
    { type: "open_app", app: "skills", filter: { tag: "x" } },
    { type: "filter_projects", tag: "" },
    { type: "filter_projects", tag: "x".repeat(41) },
    { type: "highlight_skill", skill: "kubernetes" },
    { type: "open_evidence", kind: "project", id: "does-not-exist" },
    { type: "open_evidence", kind: "project", id: "portfolio-site" },
    { type: "open_evidence", kind: "file", id: "deppy" },
  ])("rejects %j", (input) => {
    expect(parseDesktopAction(input)).toBeNull();
  });

  it("resolves evidence to the right window with a highlight", () => {
    const action = parseDesktopAction({ type: "open_evidence", kind: "certification", id: "az-900" })!;
    expect(resolveDesktopAction(action).commands).toEqual([{ type: "open", id: "certifications", highlight: "az-900" }]);
  });

  it("filter_projects opens the Projects window filtered", () => {
    const action = parseDesktopAction({ type: "filter_projects", tag: "Django" })!;
    expect(resolveDesktopAction(action).commands).toEqual([{ type: "open", id: "projects", filter: { tag: "Django" } }]);
  });

  it("the resume URL comes from content, never from the action", () => {
    const action = parseDesktopAction({ type: "open_resume", url: "https://evil.example" })!;
    expect(resolveDesktopAction(action).openUrl).toBe(profile.resume.url);
  });
});

describe("assistant link labels", () => {
  it("names the window, filter, skill or evidence item a link opens", () => {
    expect(actionLabel({ type: "open_app", app: "experience" })).toBe("Experience");
    expect(actionLabel({ type: "open_app", app: "projects", filter: { tag: "Python" } })).toBe("Projects: Python");
    expect(actionLabel({ type: "filter_projects", tag: "AWS" })).toBe("Projects: AWS");
    expect(actionLabel({ type: "highlight_skill", skill: "Kubernetes" })).toBe("Skills: Kubernetes");
    expect(actionLabel({ type: "open_resume" })).toBe("Résumé");
    expect(actionLabel({ type: "open_evidence", kind: "experience", id: "fidelity-2024" })).toBe("Fidelity Investments");
    expect(actionLabel({ type: "open_evidence", kind: "project", id: "deppy" })).toBe("Deppy: Your Virtual Companion");
  });
});
