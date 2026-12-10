# Phase 1: modernize + window manager — results

Completed 10 December 2026 on branch `phase-1-modernize`.

## Acceptance criteria

| Criterion | Result |
|---|---|
| Builds clean in CI | `npm run check` passes locally from a clean `npm ci`: lint, typecheck, 33 unit tests, production build. The same steps run in `.github/workflows/ci.yml`. |
| Lighthouse 90+ on the fallback (mobile) layout | Mobile: **Performance 95**, Accessibility 100, Best Practices 100, SEO 100. Desktop: 100 / 100 / 100 / 100. |
| Windows controllable programmatically | Central window manager (`src/lib/window-manager.ts`) plus a validated action allowlist (`src/lib/desktop-actions.ts`), unit-tested. A 22-step browser test (lock screen on load on desktop and not on phones, drag, focus, minimize, restore, maximize, Escape, start-menu search, lazy contact form) passed with no console errors or failed requests. |

## What changed

- **Stack:** Next.js 12 → 16 (App Router, static export), React 17 → 19, MUI 5 → 9, JavaScript → TypeScript 6.0, Node 16 → 24.
- **Removed:** Bootstrap, react-bootstrap, cdbreact, emailjs-com (now the maintained `@emailjs/browser`), next-compose-plugins, next-images, gh-pages, react-dnd, Font Awesome, the unused captcha package and the `pages/api` example. Known vulnerabilities went from 49 to 0.
- **One UI system:** MUI only.
- **Content-driven:** every window renders from `content/*.json`. Nothing career-related is hard-coded in components.
- **Window manager:** before, each desktop icon mounted all seven windows (56 hidden dialogs). Now one reducer owns open, focus, z-order, minimize, maximize, filter and highlight, and the taskbar shows open windows like Windows does.
- **Mobile:** below 900 px, a stacked single-column layout with the same section components replaces the "use a PC" warning.
- **Accessibility:** real buttons and links, labelled window controls, keyboard support (Enter opens, Escape closes), visible focus, `prefers-reduced-motion`.
- **SEO:** title, description, Open Graph, canonical URL, `robots.txt`, `sitemap.xml`. All content is in the static HTML.
- **Images:** the roughly 14 MB of original images the site used became about 0.75 MB of WebP (all of `public/`). Originals are kept in `assets-src/`, and `npm run images` regenerates the WebP files.
- **Deploy:** the old workflow is replaced with `pages.yml`. The base path now comes from the Pages settings: empty for www.roshandadlani.com, `/MyPortfolio` only if the site were served from github.io again. That ends the old trade-off where a hard-coded `basePath` fixed the deployed site but blanked `npm run dev`. If a base path is set, a build step fails when any asset URL lacks it.

## Numbers to know

- **First-load JavaScript: 242 KB gzipped.** The plan targeted "~200 KB". React 19 and the Next.js runtime alone are about 158 KB of that. The site's own code plus MUI is about 84 KB, after the start menu, lock screen, window frames and contact form were moved to on-demand chunks. Getting under 200 KB would mean replacing MUI, which isn't worth it at these Lighthouse scores.
- **Mobile LCP 3.2 s** under Lighthouse's simulated slow 4G. Desktop LCP is 0.7 s.

## Not changed on purpose

- **Contact form** still sends through EmailJS with the same template. Phase 2 swaps `src/lib/contact.ts` to Lambda + SES.
- **Lock screen** opens on every desktop visit and from Start → Power, as before. It is skipped on phones, where the stacked layout is shown directly. The boot screen and role picker come in Phase 3.
- **Content wording** is unchanged. Open questions are in `docs/phase-0/REVIEW.md`.
