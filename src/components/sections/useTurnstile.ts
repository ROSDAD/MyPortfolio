"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// Minimal typing for the parts of Cloudflare Turnstile's explicit-render API we use.
interface Turnstile {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Turnstile> | undefined;

function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile missing")));
    s.onerror = () => {
      loading = undefined; // allow a retry on the next mount
      reject(new Error("Turnstile failed to load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * Renders the Turnstile widget into the returned ref and exposes its token.
 * The script is only fetched once the form scrolls into view, not on first paint.
 */
export function useTurnstile(siteKey: string) {
  const ref = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [token, setToken] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;

    // Both layouts are in the page (one hidden by CSS), and on phones the form sits
    // far down: only fetch the script and run the check once the form is on screen.
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        loadTurnstile()
          .then((ts) => {
            if (cancelled) return;
            widget.current = ts.render(el, {
              sitekey: siteKey,
              action: "contact",
              callback: (t: string) => setToken(t),
              "expired-callback": () => setToken(""),
              "error-callback": () => setToken(""),
            });
          })
          .catch(() => !cancelled && setFailed(true));
      },
      { rootMargin: "200px" },
    );
    seen.observe(el);

    return () => {
      cancelled = true;
      seen.disconnect();
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey]);

  // Tokens are single-use: get a fresh one after every submit.
  const reset = useCallback(() => {
    setToken("");
    if (widget.current) window.turnstile?.reset(widget.current);
  }, []);

  return { ref, token, failed, reset };
}
