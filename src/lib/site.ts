import { education, experience, profile } from "./content";

/** Public URL of the site, without a trailing slash. Set per environment at build time. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.roshandadlani.com").replace(/\/$/, "");

const latestDegree = education[0];
const latestRole = experience[0];

export const siteTitle = `${profile.name} | Personal Portfolio`;

/** Built only from facts in content/, so it never claims more than the site does. */
export const siteDescription =
  profile.summary ??
  [
    `Portfolio of ${profile.name}`,
    latestDegree ? `${latestDegree.degree}, ${latestDegree.institution}` : null,
    latestRole ? `${latestRole.end ? "formerly " : ""}${latestRole.title} at ${latestRole.company}` : null,
  ]
    .filter(Boolean)
    .join(" · ") + ". Projects, experience, skills and contact.";
