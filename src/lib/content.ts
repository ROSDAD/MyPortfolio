// Typed access to content/*.json: the single source of truth for every window,
// the mobile layout and (from Phase 4) Roshan's Assistant.
import profileJson from "@content/profile.json";
import educationJson from "@content/education.json";
import experienceJson from "@content/experience.json";
import projectsJson from "@content/projects.json";
import certificationsJson from "@content/certifications.json";
import activitiesJson from "@content/activities.json";
import skillsJson from "@content/skills.json";
import faqJson from "@content/faq.json";
import type {
  Activity,
  Certification,
  Education,
  EvidenceRef,
  Experience,
  FaqItem,
  Profile,
  Project,
  Skill,
  SkillsFile,
  YearMonth,
} from "./types";

export const profile = profileJson as Profile;
export const education = educationJson as Education[];
export const experience = experienceJson as Experience[];
export const projects = projectsJson as Project[];
export const certifications = certificationsJson as Certification[];
export const activities = activitiesJson as Activity[];
export const skillsFile = skillsJson as SkillsFile;
export const skills = skillsFile.skills;
export const skillCategories = skillsFile.categories;
export const faq = (faqJson as { items: FaqItem[] }).items;

/** Projects shown in the Projects window (the portfolio itself stays hidden until Roshan decides). */
export const listedProjects = projects.filter((p) => p.listedOnSite);

export function findEvidence(ref: EvidenceRef): Project | Experience | Certification | undefined {
  switch (ref.type) {
    case "project":
      return projects.find((p) => p.id === ref.id);
    case "experience":
      return experience.find((e) => e.id === ref.id);
    case "certification":
      return certifications.find((c) => c.id === ref.id);
  }
}

/** What a piece of evidence is called on the site, or null if visitors can't see it. */
export function evidenceTitle(ref: EvidenceRef): string | null {
  switch (ref.type) {
    case "project": {
      const p = listedProjects.find((x) => x.id === ref.id);
      return p ? p.title : null;
    }
    case "experience": {
      const e = experience.find((x) => x.id === ref.id);
      return e ? `${e.title}, ${e.company}` : null;
    }
    case "certification":
      return certifications.find((x) => x.id === ref.id)?.name ?? null;
  }
}

/** A skill's evidence that a visitor can open (hidden projects are left out). */
export function visibleEvidence(skill: Skill): EvidenceRef[] {
  return skill.evidence.filter((e) => evidenceTitle(e) !== null);
}

/** Case-insensitive match of a free-text tag against a project's title and stack. */
export function projectMatchesTag(project: Project, tag: string): boolean {
  const needle = tag.trim().toLowerCase();
  if (!needle) return true;
  return (
    project.title.toLowerCase().includes(needle) ||
    project.stack.some((s) => s.toLowerCase().includes(needle))
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatMonth(ym: YearMonth): string {
  const [year, month] = ym.split("-");
  const name = MONTHS[Number(month) - 1];
  return name ? `${name} ${year}` : ym;
}

export function formatPeriod(start: YearMonth, end: YearMonth | null): string {
  return `${formatMonth(start)} – ${end ? formatMonth(end) : "Present"}`;
}
