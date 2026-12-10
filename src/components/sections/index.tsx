"use client";
import type { ReactNode } from "react";
import type { AppId } from "@/lib/apps";
import { ActivitiesSection } from "./ActivitiesSection";
import { CertificationsSection } from "./CertificationsSection";
import { ContactSection } from "./ContactSection";
import { EducationSection } from "./EducationSection";
import { ExperienceSection } from "./ExperienceSection";
import { ProjectsSection } from "./ProjectsSection";
import { SkillsSection } from "./SkillsSection";

export interface SectionProps {
  highlight?: string;
  filterTag?: string;
  onClearFilter?: () => void;
}

/** One renderer per app: desktop windows and the mobile layout both use this. */
export function renderSection(id: AppId, props: SectionProps = {}): ReactNode {
  switch (id) {
    case "education":
      return <EducationSection highlight={props.highlight} />;
    case "experience":
      return <ExperienceSection highlight={props.highlight} />;
    case "projects":
      return <ProjectsSection {...props} />;
    case "skills":
      return <SkillsSection highlight={props.highlight} />;
    case "certifications":
      return <CertificationsSection highlight={props.highlight} />;
    case "activities":
      return <ActivitiesSection highlight={props.highlight} />;
    case "contact":
      return <ContactSection />;
  }
}
