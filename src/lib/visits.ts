// Anonymous visit counting for Roshan's daily digest (infra/lambda/visit): one beacon
// when the site opens and one when a view is picked. It carries the same anonymous
// browser id, device type, time zone and referring site as the assistant does, and
// nothing else. Add ?notrack to the address once to stop counting this browser
// (for Roshan's own visits); ?track turns it back on.
import { CHAT_API_URL, visitContext } from "./copilot";
import type { Role } from "./roles";

/** The visit route sits next to /chat on the same HTTP API. */
export function visitUrlFrom(chatUrl: string): string {
  return /\/chat\/?$/.test(chatUrl) ? chatUrl.replace(/\/chat\/?$/, "/visit") : "";
}

const VISIT_API_URL = visitUrlFrom(CHAT_API_URL);
const NO_TRACK_KEY = "portfolio.notrack";

/** Reads ?notrack / ?track once per page load and remembers the choice in this browser. */
function trackingAllowed(): boolean {
  try {
    const params = new URLSearchParams(location.search);
    if (params.has("notrack")) localStorage.setItem(NO_TRACK_KEY, "1");
    if (params.has("track")) localStorage.removeItem(NO_TRACK_KEY);
    return localStorage.getItem(NO_TRACK_KEY) !== "1";
  } catch {
    return true;
  }
}

/** Matches globals.css and roleBootScript: narrow screens, or touch screens held upright. */
export function isPhoneLayout(): boolean {
  const touch = navigator.maxTouchPoints > 1;
  return !matchMedia("(min-width: 900px)").matches || (touch && matchMedia("(orientation: portrait)").matches);
}

export function sendVisit(event: "load" | "view", role?: Role) {
  if (!VISIT_API_URL || typeof navigator.sendBeacon !== "function" || !trackingAllowed()) return;
  const { visitor, ...context } = visitContext(isPhoneLayout());
  if (!visitor) return; // Storage blocked: nothing to count the visitor by.
  try {
    // A plain string goes as text/plain, which needs no CORS preflight.
    navigator.sendBeacon(VISIT_API_URL, JSON.stringify({ event, role, visitor, context }));
  } catch {
    // Counting must never get in the visitor's way.
  }
}
