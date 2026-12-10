# Phase 0: content review for Roshan

Everything in `content/` was copied from the current site code, word for word where it is prose. Nothing was invented. Fields set to `null` are not stated anywhere on the site and need your input. Please go through this list. Phase 0 is accepted when you approve the content and the evidence graph.

## 1. Must answer (Copilot can't work well without these)

- [ ] **What have you done since Dec 2023?** Experience ends with the Fidelity co-op (Jul–Dec 2023), and the MS ended May 2024. If there is newer work, add it to `experience.json`.
- [ ] **Write the FAQ answers** in `content/faq.json` in your own words (13 questions; leave any null that Copilot should not answer).
- [ ] **Profile basics** in `profile.json`: `headline`, `summary`, `location`.
- [ ] **Email:** the site lists `dadlani.r@northeastern.edu`. Does that university address still work after graduating?

## 2. Skills with no evidence on the site (15 + 5 OS, of 39)

Under the Skills-as-evidence rule, each one needs a project, job or certificate that proves it, or it gets removed.

| Skill | Note |
|---|---|
| **AWS** | Most important. The whole rebuild is AWS. Phase 2 will produce evidence, but if you have earlier AWS work, add it. |
| TypeScript, Go, C#, .NET, C/C++, PHP, Laravel, Flask, JQuery, ETL, Docker, UiPath, Jira, Git | No project or job mentions them. |
| Linux, Unix, Kali Linux, Windows, macOS | Operating systems. Suggest replacing this category with a single line rather than proving each. |

For each: add the project or job that used it (with a GitHub link if possible), or say "remove".

## 3. Proven skills that are missing from the Skills window

Your own projects show these, but the Skills window doesn't list them: **Java** (Fidelity + Click-To-Cart), **Machine Learning**, **NLP**, **TensorFlow**, **OpenCV**, **MediaPipe**, **SonarQube**, **Redux**, **Socket Programming**, **Next.js**, **Material UI**, **GitHub Actions**. Java and ML/NLP are notable gaps. Add them? (`skills.json` → `evidencedButNotListed`)

## 4. Projects need their story

Each project currently has only a title, stack and links. For Copilot to explain them, fill in per project (`projects.json`):
- `problem`: what it solved, 1 sentence
- `built`: what **you** personally built, 1–2 sentences
- `outcome`: result, award or numbers (for example, the TweeSent IBM Hack Challenge 2020 result)

Also: should **this portfolio** itself be listed as a project? It is in the file as `listedOnSite: false`.

## 5. Wording to check

- Weddingz Bell: "Raised and patented a company worth $6,100 (₹500,000)". What was raised (funding?), and what was patented? As written, it reads oddly to a recruiter, and Copilot would repeat it as-is.
- Certifications: issue dates for AZ-900 and DP-900 (both `null`).
- The Slack link points to a workspace called `acmeco`. Keep or drop?

## 6. Decided by you earlier, now recorded

- Commit `ad33ae7` (Mar 2025) removed two older internships: Full Stack Web Developer Intern (Sep–Nov 2020) and Project Intern (Jan–Apr 2020). They are **not** in `experience.json`. Say if you want them back.
- Weddingz Bell dates were changed to Dec 2020 – Feb 2022 and the title to "Co-Founder, Full Stack Web Developer". The files use the new values. **Note:** these edits never reached the live site (see `ci-failure.md`).

## Files

| File | Contents |
|---|---|
| `content/profile.json` | Name, contact, resume link, social links |
| `content/education.json` | Northeastern MS, Mumbai BE |
| `content/experience.json` | Fidelity, Weddingz Bell |
| `content/projects.json` | 6 listed projects + this portfolio (unlisted) |
| `content/skills.json` | 39 skills with evidence links (the evidence graph) |
| `content/certifications.json` | AZ-900, DP-900 |
| `content/activities.json` | ISTE (3 roles), class rep, NGO volunteer |
| `content/faq.json` | Copilot FAQ, unanswered |
| `docs/phase-0/ci-failure.md` | Why deploys are broken |
