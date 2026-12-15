// The allowlist of things anything outside the desktop (Roshan's Assistant from
// Phase 4) may ask the desktop to do. Input is untrusted: every action is
// validated against the content before it turns into window commands, and
// nothing here can run code or open an arbitrary URL.
import { isAppId, windowApps, type AppId } from "./apps";
import { certifications, experience, profile, projects, skills } from "./content";
import type { WindowCommand } from "./window-manager";

export type DesktopAction =
  | { type: "open_app"; app: AppId; filter?: { tag: string } }
  | { type: "filter_projects"; tag: string }
  | { type: "highlight_skill"; skill: string }
  | { type: "open_resume" }
  | { type: "open_evidence"; kind: "project" | "experience" | "certification"; id: string };

export interface ResolvedAction {
  commands: WindowCommand[];
  /** Only ever a URL that comes from content/, never from the action itself. */
  openUrl?: string;
}

const MAX_TAG_LENGTH = 40;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function cleanTag(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const tag = v.trim();
  return tag.length > 0 && tag.length <= MAX_TAG_LENGTH ? tag : null;
}

/** Returns a valid action, or null for anything not on the allowlist. */
export function parseDesktopAction(input: unknown): DesktopAction | null {
  if (!isRecord(input)) return null;
  switch (input.type) {
    case "open_app": {
      if (!isAppId(input.app)) return null;
      if (input.filter === undefined) return { type: "open_app", app: input.app };
      if (input.app !== "projects" || !isRecord(input.filter)) return null;
      const tag = cleanTag(input.filter.tag);
      return tag ? { type: "open_app", app: input.app, filter: { tag } } : null;
    }
    case "filter_projects": {
      const tag = cleanTag(input.tag);
      return tag ? { type: "filter_projects", tag } : null;
    }
    case "highlight_skill":
      return typeof input.skill === "string" && skills.some((s) => s.id === input.skill)
        ? { type: "highlight_skill", skill: input.skill }
        : null;
    case "open_resume":
      return { type: "open_resume" };
    case "open_evidence": {
      const { kind, id } = input;
      if (typeof id !== "string") return null;
      const exists =
        (kind === "project" && projects.some((p) => p.id === id && p.listedOnSite)) ||
        (kind === "experience" && experience.some((e) => e.id === id)) ||
        (kind === "certification" && certifications.some((c) => c.id === id));
      return exists ? { type: "open_evidence", kind, id } : null;
    }
    default:
      return null;
  }
}

const EVIDENCE_WINDOW: Record<"project" | "experience" | "certification", AppId> = {
  project: "projects",
  experience: "experience",
  certification: "certifications",
};

export function resolveDesktopAction(action: DesktopAction): ResolvedAction {
  switch (action.type) {
    case "open_app":
      return { commands: [{ type: "open", id: action.app, filter: action.filter }] };
    case "filter_projects":
      return { commands: [{ type: "open", id: "projects", filter: { tag: action.tag } }] };
    case "highlight_skill":
      return { commands: [{ type: "open", id: "skills", highlight: action.skill }] };
    case "open_resume":
      return { commands: [], openUrl: profile.resume.url };
    case "open_evidence":
      return { commands: [{ type: "open", id: EVIDENCE_WINDOW[action.kind], highlight: action.id }] };
  }
}

/** The link text for an action, shown under an answer: the visitor clicks it to open the window. */
export function actionLabel(action: DesktopAction): string {
  switch (action.type) {
    case "open_app":
      return action.filter ? `${windowApps[action.app].title}: ${action.filter.tag}` : windowApps[action.app].title;
    case "filter_projects":
      return `Projects: ${action.tag}`;
    case "highlight_skill":
      return `Skills: ${action.skill}`;
    case "open_resume":
      return "Résumé";
    case "open_evidence":
      return evidenceLabel(action.kind, action.id);
  }
}

/** A project's title, a job's company or a certification's name. */
export function evidenceLabel(kind: "project" | "experience" | "certification", id: string): string {
  if (kind === "project") return projects.find((p) => p.id === id)?.title ?? "Project";
  if (kind === "experience") return experience.find((e) => e.id === id)?.company ?? "Experience";
  return certifications.find((c) => c.id === id)?.name ?? "Certification";
}
