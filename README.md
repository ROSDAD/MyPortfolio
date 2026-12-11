# Roshan Dadlani — Portfolio

A portfolio you explore like a Windows desktop: Education, Skills, Projects, Experience, Certifications, Activities and Contact open as windows. Phones and small tablets get a stacked, readable layout with the same content.

Live: https://www.roshandadlani.com (rosdad.github.io/MyPortfolio redirects there)

## Run it

Requires Node.js 24 (see `.nvmrc`).

```bash
npm ci
npm run dev        # http://localhost:3000
npm run check      # lint + typecheck + unit tests + production build
```

`npm run build` writes the static site to `out/`, and `npm run preview` serves it. The site is served from the root of its domain, so no base path is needed. If it is ever served from a subpath again, set `NEXT_PUBLIC_BASE_PATH` (e.g. `/MyPortfolio`) at build time; the Pages workflow reads it from the Pages settings automatically. On Windows Git Bash, prefix such a command with `MSYS_NO_PATHCONV=1`, or Git Bash rewrites `/MyPortfolio` into a Windows path.

## Changing content

All career content lives in [`content/`](content/) as JSON: profile, education, experience, projects, skills, certifications, activities and the Copilot FAQ. The desktop windows, the mobile layout and (from Phase 4) Roshan Copilot all read these files, so one edit updates everything. `npm test` checks the files: unique ids, valid dates, existing images, and that every skill's evidence points at a real project, job or certification.

Images: put originals in `assets-src/`, then run `npm run images` to write web-sized WebP files into `public/`.

## How it's built

| Path | What |
|---|---|
| `src/app/` | Next.js App Router: layout, page, metadata, robots, sitemap |
| `src/components/desktop/` | Desktop shell: icons, windows, taskbar, start menu, lock screen |
| `src/components/sections/` | One component per window's content, shared by desktop and mobile |
| `src/components/mobile/` | Stacked layout below 900 px |
| `src/lib/window-manager.ts` | Pure reducer that owns every window's state (open, focus, minimize, maximize, filter, highlight) |
| `src/lib/desktop-actions.ts` | Validated allowlist of actions that may drive the desktop (Copilot's entry point) |
| `src/lib/content.ts` | Typed access to `content/` |
| `tests/` | Vitest unit tests |

The site is a fully static export (`output: "export"`). The URL subpath comes from `NEXT_PUBLIC_BASE_PATH`, and every file in `public/` is referenced through `asset()` so the subpath is never forgotten.

## Deployment

- **CI** (`.github/workflows/ci.yml`) runs lint, typecheck, tests and a build on every pull request, and typechecks, tests and synthesizes the AWS stack in `infra/`.
- **AWS** (`.github/workflows/deploy-aws.yml`) deploys `master` to S3 + CloudFront. GitHub signs in with OIDC, so no AWS keys are stored. `rollback.yml` switches back to an earlier release in seconds, and `deploy-infra.yml` applies `infra/` changes.
- **GitHub Pages** (`.github/workflows/pages.yml`) still serves www.roshandadlani.com until DNS is switched to CloudFront.
- **Contact form**: browser → API Gateway → Lambda → SES, with a Cloudflare Turnstile check. Set `NEXT_PUBLIC_CONTACT_API_URL` to the stack's `ContactApiUrl` output; locally, Turnstile uses Cloudflare's test key.

Setup, DNS steps, rollback and teardown are in [docs/phase-2/RUNBOOK.md](docs/phase-2/RUNBOOK.md).

The rebuild plan and its phases are tracked in `docs/`.
