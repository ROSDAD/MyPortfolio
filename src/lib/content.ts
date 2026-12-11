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
