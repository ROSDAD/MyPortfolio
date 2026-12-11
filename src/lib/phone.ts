// The phone layout (below 900px): an iOS-style home screen whose apps open the
// same sections as the desktop windows, full screen.
import { link, resumeApp, windowApps, WINDOW_APP_IDS, type AppId, type LinkApp, type WindowApp } from "./apps";
import { parseDesktopAction, resolveDesktopAction } from "./desktop-actions";

/** One open app on the phone. The Assistant is an app too. */
export type PhoneScreen = { app: AppId | "assistant"; highlight?: string; filterTag?: string };

export const isPhoneApp = (v: unknown): v is PhoneScreen["app"] =>
  v === "assistant" || (typeof v === "string" && (WINDOW_APP_IDS as readonly string[]).includes(v));

/** Home screen grid: the sections first, then Roshan's other places online. */
export const phoneGrid: (WindowApp | LinkApp)[] = [
  windowApps.experience,
  windowApps.projects,
  windowApps.skills,
  windowApps.education,
  windowApps.certifications,
  windowApps.activities,
  ...["github", "scholar", "youtube", "slack", "discord", "instagram", "spotify"].map((id) => link(id)),
];

/** The dock, after the Assistant (shown only when the chat API is configured). */
export const phoneDock: (WindowApp | LinkApp)[] = [windowApps.contact, resumeApp, link("linkedin")];

/**
 * What an untrusted action (from the Assistant or a skill's evidence) does on the
 * phone: open an app, or open a URL from content/. Same allowlist as the desktop;
 * null for anything not on it.
 */
export function phoneTarget(input: unknown): { open: PhoneScreen } | { url: string } | null {
  const action = parseDesktopAction(input);
  if (!action) return null;
  const { commands, openUrl } = resolveDesktopAction(action);
  if (openUrl) return { url: openUrl };
  const cmd = commands.find((c) => c.type === "open");
  if (!cmd || cmd.type !== "open") return null;
  return { open: { app: cmd.id, highlight: cmd.highlight, filterTag: cmd.filter?.tag } };
}

/** The status bar clock: hours and minutes, no AM/PM, as on a phone. */
export function phoneTime(d: Date, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" })
    .formatToParts(d)
    .filter((p) => p.type !== "dayPeriod")
    .map((p) => p.value)
    .join("")
    .trim();
}

/** The phone's own Assistant icon (an original orb); the desktop keeps the Copilot icon. */
export const PHONE_ASSISTANT_ICON = "/icons/system/assistant-orb.svg";

/** CSS variables for .phone-wallpaper (globals.css), one image per view. */
export const phoneWallpaperVars = (asset: (path: string) => string) => ({
  "--phone-wallpaper-explorer": `url("${asset("/images/phone-explorer.webp")}")`,
  "--phone-wallpaper-recruiter": `url("${asset("/images/phone-recruiter.webp")}")`,
});
