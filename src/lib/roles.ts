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
 * Runs in <head> before first paint, so nothing flashes:
 * - <html data-role>: the saved role, which picks the wallpaper in CSS.
 * - <html data-locked>: every desktop-width visit starts at the lock screen; CSS
 *   shows a lock-screen cover until the real lock screen has loaded.
 * - <html data-first-visit>: no saved role yet, so the boot screen plays first.
 * Phones get none of these. Storage can be blocked (private mode, policies):
 * then every visit is a first visit.
 */
export const roleBootScript = `(function(){var d=document.documentElement,r=null;try{r=localStorage.getItem(${JSON.stringify(
  ROLE_STORAGE_KEY,
)})}catch(e){}var known=r==="recruiter"||r==="explorer";if(known)d.dataset.role=r;if(!(window.matchMedia&&matchMedia("(min-width: 900px)").matches))return;d.dataset.locked="";if(!known)d.dataset.firstVisit=""})();`;
