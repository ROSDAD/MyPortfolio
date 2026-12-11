import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  activities,
  certifications,
  education,
  experience,
  findEvidence,
  formatPeriod,
  profile,
  projectMatchesTag,
  projects,
  skills,
  skillsFile,
} from "@/lib/content";
import { desktopApps, pinnedLinks, recommendedLinks, taskbarLinks } from "@/lib/apps";

const publicFile = (p: string) => path.join(import.meta.dirname, "..", "public", p);
const YM = /^\d{4}-(0[1-9]|1[0-2])$/;

describe("content files", () => {
  it("ids are unique within each file", () => {
    for (const list of [education, experience, projects, certifications, activities, skills]) {
      const ids = list.map((x) => x.id);
      expect(new Set(ids).size, ids.join(",")).toBe(ids.length);
    }
  });

  it("every evidence link points at a real project, job or certification", () => {
    const refs = [...skills.flatMap((s) => s.evidence), ...skillsFile.evidencedButNotListed.items.flatMap((i) => i.evidence)];
    for (const ref of refs) expect(findEvidence(ref), `${ref.type}:${ref.id}`).toBeDefined();
  });

  it("every skill belongs to a declared category", () => {
    const cats = new Set(skillsFile.categories.map((c) => c.id));
    for (const s of skills) expect(cats.has(s.category), s.id).toBe(true);
  });

  it("dates are YYYY-MM and never end before they start", () => {
    for (const x of [...education, ...experience, ...activities]) {
      expect(x.start).toMatch(YM);
      if (x.end) {
        expect(x.end).toMatch(YM);
        expect(x.end >= x.start, x.id).toBe(true);
      }
    }
  });

  it("every image and icon referenced exists in public/", () => {
    const paths = [
      ...projects.map((p) => p.image),
      ...certifications.map((c) => c.image),
      ...skills.map((s) => s.icon),
      ...desktopApps.map((a) => a.icon),
      ...[...pinnedLinks, ...recommendedLinks, ...taskbarLinks].map((l) => l.icon),
    ].filter((p): p is string => p !== null);
    for (const p of paths) expect(existsSync(publicFile(p)), p).toBe(true);
  });

  it("links are absolute https or mailto URLs", () => {
    const urls = [
      profile.resume.url,
      ...profile.links.map((l) => l.url),
      ...projects.flatMap((p) => p.links.map((l) => l.url)),
      ...certifications.map((c) => c.verifyUrl),
    ];
    for (const u of urls) expect(u, u).toMatch(/^(https:\/\/|mailto:)/);
  });
});

describe("helpers", () => {
  it("formats periods like the original site", () => {
    expect(formatPeriod("2023-07", "2023-12")).toBe("Jul 2023 – Dec 2023");
    expect(formatPeriod("2024-06", null)).toBe("Jun 2024 – Present");
  });

  it("matches project tags against title and stack, case-insensitively", () => {
    const deppy = projects.find((p) => p.id === "deppy")!;
    expect(projectMatchesTag(deppy, "django")).toBe(true);
    expect(projectMatchesTag(deppy, "TensorFlow")).toBe(true);
    expect(projectMatchesTag(deppy, "kubernetes")).toBe(false);
  });
});

describe("site description", () => {
  it("describes the current job as current, not 'formerly'", async () => {
    const { siteDescription } = await import("@/lib/site");
    const current = experience.find((e) => e.end === null);
    if (current) {
      expect(siteDescription).toContain(`${current.title} at ${current.company}`);
      expect(siteDescription).not.toContain(`formerly ${current.title}`);
    }
  });
});
