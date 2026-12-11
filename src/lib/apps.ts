import { profile } from "./content";

/** Apps that open a window. Copilot's allowlist (Phase 4) is built on these ids. */
export const WINDOW_APP_IDS = [
  "education",
  "skills",
  "projects",
  "experience",
  "certifications",
  "activities",
  "contact",
] as const;

export type AppId = (typeof WINDOW_APP_IDS)[number];

export function isAppId(value: unknown): value is AppId {
  return typeof value === "string" && (WINDOW_APP_IDS as readonly string[]).includes(value);
}

export interface WindowApp {
  kind: "window";
  id: AppId;
  title: string;
  icon: string;
}

export interface LinkApp {
  kind: "link";
  id: string;
  title: string;
  icon: string;
  url: string;
  subtext?: string;
}

export const windowApps: Record<AppId, WindowApp> = {
  education: { kind: "window", id: "education", title: "Education", icon: "/icons/apps/education.webp" },
  skills: { kind: "window", id: "skills", title: "Skills", icon: "/icons/system/skills.webp" },
  projects: { kind: "window", id: "projects", title: "Projects", icon: "/icons/system/projects.webp" },
  experience: { kind: "window", id: "experience", title: "Experience", icon: "/icons/system/experience.webp" },
  certifications: {
    kind: "window",
    id: "certifications",
    title: "Certifications",
    icon: "/icons/system/certifications.webp",
  },
  activities: { kind: "window", id: "activities", title: "Activities", icon: "/icons/system/activities.webp" },
  contact: { kind: "window", id: "contact", title: "Contact Me", icon: "/icons/apps/contact-me.webp" },
};

const LINK_ICONS: Record<string, string> = {
  github: "/icons/apps/github.webp",
  linkedin: "/icons/apps/linkedin.webp",
  scholar: "/icons/apps/google-scholar.webp",
  youtube: "/icons/apps/youtube.webp",
  discord: "/icons/apps/discord.webp",
  instagram: "/icons/apps/instagram.webp",
  spotify: "/icons/apps/spotify.webp",
  slack: "/icons/apps/slack.webp",
};

export function link(id: string, withSubtext = false): LinkApp {
  const l = profile.links.find((x) => x.id === id);
  if (!l) throw new Error(`content/profile.json has no link with id "${id}"`);
  return {
    kind: "link",
    id: l.id,
    title: l.label,
    icon: LINK_ICONS[l.id] ?? "/icons/system/folder.webp",
    url: l.url,
    subtext: withSubtext && l.handle ? `@${l.handle}` : undefined,
  };
}

export const resumeApp: LinkApp = {
  kind: "link",
  id: "resume",
  title: "Resume",
  icon: "/icons/system/pdf1.webp",
  url: profile.resume.url,
};

export const emailApp: LinkApp = {
  kind: "link",
  id: "email",
  title: "Email",
  icon: "/icons/apps/outlook.webp",
  url: `mailto:${profile.contact.email}`,
  subtext: profile.contact.email,
};

/** Desktop icon order, as on the original site. */
export const desktopApps: (WindowApp | LinkApp)[] = [
  windowApps.education,
  windowApps.skills,
  windowApps.projects,
  windowApps.experience,
  windowApps.certifications,
  windowApps.activities,
  windowApps.contact,
  resumeApp,
];

export const taskbarLinks: LinkApp[] = ["github", "linkedin", "scholar", "youtube", "slack", "discord"].map((id) =>
  link(id),
);

export const pinnedLinks: LinkApp[] = [resumeApp, ...["github", "linkedin", "scholar", "youtube"].map((id) => link(id))];

export const recommendedLinks: LinkApp[] = [
  link("linkedin", true),
  link("slack", true),
  emailApp,
  link("discord", true),
  link("instagram", true),
  link("spotify", true),
];
