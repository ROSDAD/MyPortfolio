import { describe, expect, it } from "vitest";
import { evidenceTitle, findEvidence, skills, visibleEvidence } from "@/lib/content";

/**
 * Skills the site lists without anything visitors can open to prove them. The plan's
 * rule is that each one gets evidence or is removed; this list may only shrink.
 */
const AWAITING_EVIDENCE = [
  "c-cpp",
  "jquery",
  "typescript",
  "csharp",
  "bootstrap",
  "laravel",
  "dotnet",
  "etl",
  "linux",
  "unix",
  "kali",
  "windows",
  "macos",
  "git",
  "docker",
  "uipath",
  "jira",
];

describe("skills as evidence", () => {
  it("points every evidence link at something that exists", () => {
    for (const s of skills) for (const e of s.evidence) expect(findEvidence(e), `${s.id} -> ${e.type}:${e.id}`).toBeDefined();
  });

  it("gives every new skill visible evidence", () => {
    const missing = skills.filter((s) => visibleEvidence(s).length === 0).map((s) => s.id);
    expect(missing.filter((id) => !AWAITING_EVIDENCE.includes(id))).toEqual([]);
  });

  it("keeps the waiting list current", () => {
    for (const id of AWAITING_EVIDENCE) {
      const skill = skills.find((s) => s.id === id);
      expect(skill, `${id} is no longer a skill: remove it from AWAITING_EVIDENCE`).toBeDefined();
      expect(visibleEvidence(skill!), `${id} has evidence now: remove it from AWAITING_EVIDENCE`).toEqual([]);
    }
  });

  it("names evidence the way the windows do and hides unlisted projects", () => {
    expect(evidenceTitle({ type: "experience", id: "fidelity-2024" })).toBe("Full Stack Engineer, Fidelity Investments");
    expect(evidenceTitle({ type: "certification", id: "aws-ccp" })).toBe("AWS Certified Cloud Practitioner");
    expect(evidenceTitle({ type: "project", id: "deppy" })).toBe("Deppy: Your Virtual Companion");
    expect(evidenceTitle({ type: "project", id: "portfolio-site" })).toBeNull();
    const js = skills.find((s) => s.id === "javascript")!;
    expect(visibleEvidence(js).some((e) => e.id === "portfolio-site")).toBe(false);
  });

  it("links AWS to the certification", () => {
    const aws = skills.find((s) => s.id === "aws")!;
    expect(visibleEvidence(aws)).toContainEqual({ type: "certification", id: "aws-ccp" });
  });
});
