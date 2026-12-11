// Visitor roles (Phase 3). Both roles get the same desktop, icons and windows;
// only the wallpaper, the welcome text and (from Phase 4) Copilot's tone and
// prompts change.

export type Role = "recruiter" | "explorer";

export const ROLES: readonly Role[] = ["recruiter", "explorer"];
export const DEFAULT_ROLE: Role = "explorer";
export const ROLE_STORAGE_KEY = "portfolio.role";

export const isRole = (value: unknown): value is Role => value === "recruiter" || value === "explorer";

export const roleCopy: Record<Role, { label: string; pitch: string }> = {
  recruiter: { label: "Recruiter", pitch: "The highlights, fast: experience, projects and résumé." },
  explorer: { label: "Explorer", pitch: "The full story, at your own pace." },
};

export const lockScreenNote =
  "I built two versions of this desktop: one for recruiters in a hurry, and one for everyone else. Pick yours, you can switch anytime.";

/**
 * Runs in <head> before first paint. Copies the saved role onto <html data-role>
 * so CSS shows the right wallpaper with no flash, and marks a first desktop visit
 * with <html data-first-visit> so the boot screen covers the page from the start.
 * Storage can be blocked (private mode, policies): then every visit is a first visit.
 */
export const roleBootScript = `(function(){var d=document.documentElement;try{var r=localStorage.getItem(${JSON.stringify(
  ROLE_STORAGE_KEY,
)});if(r==="recruiter"||r==="explorer"){d.dataset.role=r;return}}catch(e){}if(window.matchMedia&&matchMedia("(min-width: 900px)").matches)d.dataset.firstVisit=""})();`;
