# Phase 0: why deployment stopped

Investigated 10 December 2026 from the repo, the public GitHub API and the live site.

## The short version

1. **The live site works.** It is served at https://www.roshandadlani.com, and rosdad.github.io/MyPortfolio redirects there. (Corrected 10 Dec 2026, see Finding 1.)
2. **Every push since December 2024 has failed to deploy at all**, so the Feb and Mar 2025 content edits never went live.

## Finding 1 (corrected): the live site works, from a custom domain

The first version of this document said the live site was blank, because its HTML asks for `/_next/...` at the site root and `https://rosdad.github.io/_next/...` returns 404. **That was wrong.** rosdad.github.io/MyPortfolio answers with a 301 redirect to **https://www.roshandadlani.com**, and at the root of that domain `/_next/...` is the correct path. Loaded in a real browser (10 Dec 2026), the site renders its lock screen and desktop with zero failed requests.

**Background (from Roshan):** when the site was served from the `/MyPortfolio` subpath, the deployed site was blank without `basePath`, and with `basePath` hard-coded, local `npm run dev` was blank instead. Serving from the custom domain's root removed the need for `basePath`, which is why it is commented out in `next.config.js`.

**Phase 1 removes the trade-off:** the base path is an environment variable set only at deploy time, from the Pages settings (empty for the custom domain), so local and deployed builds both work.

## Finding 2: deploys stopped after 6 December 2024 (verified timeline, likely cause)

From the GitHub deployments API (`github-pages` environment):

| Date | Commit | Result |
|---|---|---|
| 2023-11 → 2024-05 | 9 deploys | success, later superseded |
| **2024-12-06** | `3b0976e` "resume changed" | **success, currently live** |
| 2025-02-20 | `8b9cdd3` "Resume updated" | no deployment |
| 2025-03-05 | `66b84bc`, `ad33ae7`, `1587088` (experience edits) | no deployment |
| 2025-03-05 | `d7b61c9`, `9073977` "yaml changed" | no deployment |

So the live site does **not** include the Mar 2025 experience edits. Verified in its JavaScript on 10 Dec 2026: it still shows "Co-Founder, Hiring Manager", "Dec 2020 – Mar 2023" and both older internships. (The Feb 2025 resume commit kept the same Google Drive file, so the live resume link is current.)

- **Likely cause of the Feb 2025 failure:** GitHub retired `actions/upload-artifact@v3` on 30 Jan 2025, and that retirement also broke `actions/upload-pages-artifact@v1/v2`, which depend on it. Workflows still on those versions started failing automatically. The "yaml changed" commits bumped the actions to current majors, which fits that diagnosis.
- **Why it still fails after the bump:** not determined. The public API reports **zero workflow runs** for this repo (the run history appears to have been deleted), so there is no log to read. Remaining suspects: Node 16 on current runners, `npm ci` peer-dependency conflicts, and `next export` with this config. A local build could not be tried: Node.js is not installed on this machine.

**To close this out:** open the Actions tab on GitHub (signed in), or run the workflow once with "Run workflow" (`workflow_dispatch`), and copy the first red step's log into this file.

## Other defects in the deploy setup (verified, in committed files)

- `npm run deploy` runs `gh-pages -d build`, but Next.js never writes a `build/` folder. The `gh-pages` branch (last updated 2023-07-13) holds a raw `.next` build directory, not a site, and is **not** what Pages serves today (its build ID `GPRMM13…` differs from the live `tojimX9…`).
- There is a stray `main` branch holding only an "Initial commit" from 2023-05-31, unrelated to `master`.
- `next export` as a separate command is removed in modern Next.js (`output: 'export'` replaces it).
- The workflow pins Node 16, which is end-of-life.

## What this means for the plan

No stopgap is needed: the site is up. Merging Phase 1 into `master` deploys through the new workflow and publishes the 2025 experience edits.

## Snapshot

The pre-rebuild state is tagged locally as `pre-rebuild-2026-12-10` (master at `9073977`). The live build ID at investigation time was `tojimX9-EHOLNAr2LUz49`, deployed from commit `3b0976e`.
