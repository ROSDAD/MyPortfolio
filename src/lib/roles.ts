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

/** Roshan's Assistant's opening line, suggested questions and later quick questions for each view. */
export const copilotIntro: Record<Role, { greeting: string; phoneGreeting: string; prompts: readonly string[]; more: readonly string[] }> = {
  recruiter: {
    greeting: "Hi, I'm Roshan's Assistant. Ask me about his experience, skills or fit for your role, and I'll link you to the right windows as we go.",
    phoneGreeting: "Hi, I'm Roshan's Assistant. Ask me about his experience, skills or fit for your role, and I'll link you to the right apps as we go.",
    prompts: [
      "Give me a 30-second summary",
      "Is he authorized to work in the US?",
      "What has he built on AWS?",
      "Why should we hire him?",
    ],
    /** More quick questions, offered above the input once the conversation has started. */
    more: ["What does he do at Fidelity?", "Can I see his resume?", "What certifications does he have?", "Where is he based?", "How do I get in touch with him?"],
  },
  explorer: {
    greeting: "Hi, I'm Roshan's Assistant. Ask me anything about Roshan's work and projects, and I'll show you around the desktop.",
    phoneGreeting: "Hi, I'm Roshan's Assistant. Ask me anything about Roshan's work and projects, and I'll link you to the right apps as we go.",
    prompts: [
      "What's his strongest project?",
      "Show me his machine learning work",
      "What does he do at Fidelity?",
      "What does he do outside work?",
    ],
    more: ["Tell me about Weddingz Bell", "Has he published any research?", "Which of his projects use Python?", "What certifications does he have?", "How do I get in touch with him?"],
  },
};

/** The hint shown once per visit next to the assistant's taskbar button. */
export const copilotNudge: Record<Role, string> = {
  recruiter: "Short on time? Ask Roshan's Assistant.",
  explorer: "Got a question? Ask Roshan's Assistant.",
};

export const lockScreenNote =
  "I built two versions of this desktop: one for recruiters in a hurry, and one for everyone else. Pick yours, you can switch anytime.";

/**
 * Runs in <head> before first paint, so nothing flashes:
 * - <html data-role>: the saved role, which picks the wallpaper in CSS.
 * - <html data-locked>: every desktop-width visit starts at the lock screen; CSS
 *   shows a lock-screen cover until the real lock screen has loaded.
 * - <html data-first-visit>: no saved role yet, so the boot screen plays first.
 * - <html data-touch>: a touch screen. Held upright (portrait) it gets the phone
 *   layout at any width: iPad Safari often reports a desktop-wide window.
 * - <html data-phone-lock>: phones (and touch screens in portrait) instead start at the phone lock screen, with no
 *   boot (the phone layout shows its own lock screen in the server HTML). Its
 *   view buttons ([data-unlock]) work from here until React takes over (it sets
 *   <html data-phone-ready>), so a tap while the page loads, or on a page whose
 *   scripts never load, still unlocks it.
 * Storage can be blocked (private mode, policies):
 * then every visit is a first visit.
 */
export const roleBootScript = `(function(){var d=document.documentElement,k=${JSON.stringify(
  ROLE_STORAGE_KEY,
)},r=null;try{r=localStorage.getItem(k)}catch(e){}var known=r==="recruiter"||r==="explorer";if(known)d.dataset.role=r;var m=window.matchMedia,t=(navigator.maxTouchPoints||0)>1;if(t)d.dataset.touch="";if(!(m&&matchMedia("(min-width: 900px)").matches)||(t&&m&&matchMedia("(orientation: portrait)").matches)){d.dataset.phoneLock="";document.addEventListener("click",function(e){if(d.dataset.phoneReady!==undefined)return;var b=e.target&&e.target.closest&&e.target.closest("[data-unlock]"),v=b&&b.getAttribute("data-unlock");if(v!=="recruiter"&&v!=="explorer")return;d.dataset.role=v;delete d.dataset.phoneLock;try{localStorage.setItem(k,v)}catch(x){}});return}d.dataset.locked="";if(!known)d.dataset.firstVisit=""})();`;

/** The line under Roshan's name in the phone's profile widget. */
export const phoneWidgetLine: Record<Role, string> = {
  recruiter: "Résumé, experience and projects, one tap away.",
  explorer: "Every app here is a part of the story. Tap around.",
};

/** The phone lock screen's version of lockScreenNote. */
export const phoneLockNote =
  "I built two versions of this site: one for recruiters in a hurry, and one for everyone else. Pick yours, you can switch anytime.";
