# Phase 0: why deployment is broken

Investigated 10 December 2026 from the repo, the public GitHub API and the live site.

## The short version

1. **The live site has been broken for visitors since at least December 2024. It deploys "successfully" but renders without any styling or interactivity.**
2. **Every push since December 2024 has failed to deploy at all**, so the Feb and Mar 2025 content edits never went live.

## Finding 1: the live site cannot load its own files (verified)

The page at https://rosdad.github.io/MyPortfolio/ returns HTTP 200, but its HTML asks for its scripts and CSS at the site root:

| Request | Result |
|---|---|
| `https://rosdad.github.io/_next/static/chunks/main-eab312c0bf2a7270.js` (what the HTML asks for) | **404** |
| `https://rosdad.github.io/MyPortfolio/_next/static/chunks/main-eab312c0bf2a7270.js` (where the file actually is) | 200 |

The visitor sees only the server-rendered text ("Hi! You're Now Signed In As Roshan Dadlani…"). The desktop, the windows and the styling never load.

**Cause:** the site is served from the `/MyPortfolio` subpath, but the build has no `basePath`. In `next.config.js`, the `basePath: '/MyPortfolio'` block is commented out. The workflow's `actions/configure-pages` step (`static_site_generator: next`) tries to inject `basePath` automatically. It evidently doesn't work here, most likely because the config is wrapped in `withPlugins(...)` from `next-compose-plugins`, a shape the injector doesn't recognise.

## Finding 2: deploys stopped after 6 December 2024 (verified timeline, likely cause)

From the GitHub deployments API (`github-pages` environment):

| Date | Commit | Result |
|---|---|---|
| 2023-11 → 2024-05 | 9 deploys | success, later superseded |
| **2024-12-06** | `3b0976e` "resume changed" | **success, currently live** |
| 2025-02-20 | `8b9cdd3` "Resume updated" | no deployment |
| 2025-03-05 | `66b84bc`, `ad33ae7`, `1587088` (experience edits) | no deployment |
| 2025-03-05 | `d7b61c9`, `9073977` "yaml changed" | no deployment |

So the live site does **not** include the Feb 2025 resume link change or the Mar 2025 experience edits (the co-founder dates and the removal of the two older internships).

- **Likely cause of the Feb 2025 failure:** GitHub retired `actions/upload-artifact@v3` on 30 Jan 2025, and that retirement also broke `actions/upload-pages-artifact@v1/v2`, which depend on it. Workflows still on those versions started failing automatically. The "yaml changed" commits bumped the actions to current majors, which fits that diagnosis.
- **Why it still fails after the bump:** not determined. The public API reports **zero workflow runs** for this repo (the run history appears to have been deleted), so there is no log to read. Remaining suspects: Node 16 on current runners, `npm ci` peer-dependency conflicts, and `next export` with this config. A local build could not be tried: Node.js is not installed on this machine.

**To close this out:** open the Actions tab on GitHub (signed in), or run the workflow once with "Run workflow" (`workflow_dispatch`), and copy the first red step's log into this file.

## Other defects in the deploy setup (verified, in committed files)

- `npm run deploy` runs `gh-pages -d build`, but Next.js never writes a `build/` folder. The `gh-pages` branch (last updated 2023-07-13) holds a raw `.next` build directory, not a site, and is **not** what Pages serves today (its build ID `GPRMM13…` differs from the live `tojimX9…`).
- There is a stray `main` branch holding only an "Initial commit" from 2023-05-31, unrelated to `master`.
- `next export` as a separate command is removed in modern Next.js (`output: 'export'` replaces it).
- The workflow pins Node 16, which is end-of-life.

## What this means for the plan

The fix for Finding 1 (set `basePath`/`assetPrefix` or serve from a root domain) and a fresh, modern workflow both land in Phase 1–2. No stopgap is needed unless a working site is wanted before then. A stopgap would take about an hour: set `basePath` in `next.config.js` and run the workflow manually.

## Snapshot

The pre-rebuild state is tagged locally as `pre-rebuild-2026-12-10` (master at `9073977`). The live build ID at investigation time was `tojimX9-EHOLNAr2LUz49`, deployed from commit `3b0976e`.
