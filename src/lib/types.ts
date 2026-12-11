/** "YYYY-MM". */
export type YearMonth = string;

export interface ProfileLink {
  id: string;
  label: string;
  url: string;
  handle?: string;
  note?: string;
}

export interface Profile {
  name: string;
  handle: string;
  headline: string | null;
  summary: string | null;
  location: string | null;
  photo: string | null;
  greeting: string;
  contact: { email: string; emailNote?: string; contactFormProvider?: string };
  resume: { url: string; lastUpdated: string; public: boolean };
  links: ProfileLink[];
}

export interface Education {
  id: string;
  institution: string;
  location: string;
  degree: string;
  start: YearMonth;
  end: YearMonth | null;
  gpa: { value: number; scale: number };
  coursework: string[];
}

export interface Experience {
  id: string;
  company: string;
  location: string;
  title: string;
  start: YearMonth;
  end: YearMonth | null;
  highlights: string[];
  stack: string[];
}

export interface ProjectLink {
  type: "code" | "paper" | "video" | "demo";
  label: string;
  url: string;
}

export interface Project {
  id: string;
  title: string;
  context?: string;
  image: string | null;
  stack: string[];
  problem: string | null;
  built: string | null;
  outcome: string | null;
  links: ProjectLink[];
  listedOnSite: boolean;
}

export interface Certification {
  id: string;
  name: string;
  code: string;
  issuer: string;
  issued: YearMonth | null;
  image: string | null;
  verifyUrl: string;
}

export interface Activity {
  id: string;
  role: string;
  organization: string;
  start: YearMonth;
  end: YearMonth | null;
  highlights: string[];
}

export type EvidenceType = "project" | "experience" | "certification";

export interface EvidenceRef {
  type: EvidenceType;
  id: string;
  via?: string;
}

export interface SkillCategory {
  id: string;
  label: string;
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  icon: string | null;
  evidence: EvidenceRef[];
}

export interface SkillsFile {
  categories: SkillCategory[];
  skills: Skill[];
  evidencedButNotListed: { items: { name: string; evidence: EvidenceRef[] }[] };
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string | null;
}
