"use client";
import { Avatar, Box, Button, ButtonBase, Chip, Popover, Stack, Typography } from "@mui/material";
import { useId, useState } from "react";
import { useOptionalWindowManager } from "@/components/desktop/WindowManager";
import { evidenceTitle, skillCategories, skills, visibleEvidence } from "@/lib/content";
import type { EvidenceType, Skill } from "@/lib/types";
import { asset } from "@/lib/asset";
import { tokens } from "@/theme/theme";
import { useHighlight } from "./shared";

// Skills as evidence (Phase 6): every skill opens a panel of the projects, jobs and
// certifications that prove it. The same links back Copilot's citations.

const GROUPS: { type: EvidenceType; label: string; section: "projects" | "experience" | "certifications" }[] = [
  { type: "project", label: "Projects", section: "projects" },
  { type: "experience", label: "Experience", section: "experience" },
  { type: "certification", label: "Certifications", section: "certifications" },
];

function SkillChip({ skill, highlight, onOpen }: { skill: Skill; highlight?: string; onOpen: (el: HTMLElement, skill: Skill) => void }) {
  const { ref, active, sx } = useHighlight<HTMLDivElement>(skill.id, highlight);
  const count = visibleEvidence(skill).length;
  return (
    <Chip
      ref={ref}
      aria-current={active ? "true" : undefined}
      aria-haspopup="dialog"
      aria-label={`${skill.name}: ${count === 0 ? "no evidence yet" : `proven by ${count} item${count === 1 ? "" : "s"}`}`}
      label={
        <>
          {skill.name}
          <Box
            component="span"
            aria-hidden="true"
            sx={{
              ml: 0.75,
              px: 0.75,
              minWidth: 20,
              display: "inline-block",
              textAlign: "center",
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 700,
              lineHeight: "18px",
              ...(count > 0 ? { bgcolor: tokens.accent, color: "#000" } : { bgcolor: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.55)" }),
            }}
          >
            {count}
          </Box>
        </>
      }
      onClick={(e) => onOpen(e.currentTarget, skill)}
      avatar={
        <Avatar
          alt=""
          src={skill.icon ? asset(skill.icon) : undefined}
          slotProps={{ img: { loading: "lazy", width: 24, height: 24 } }}
          sx={{ bgcolor: "#fff", color: "#000" }}
        >
          {skill.name.charAt(0)}
        </Avatar>
      }
      sx={{
        bgcolor: active ? "rgba(255,186,0,0.25)" : "rgba(255,255,255,0.14)",
        "&:hover": { bgcolor: "rgba(255,255,255,0.24)" },
        // Letter fallback for skills without an icon (MUI otherwise greys it out).
        "& .MuiChip-avatar": { color: "#000", bgcolor: "#fff", fontWeight: 700 },
        ...sx,
      }}
    />
  );
}

function EvidencePanel({ skill, onClose }: { skill: Skill; onClose: () => void }) {
  const wm = useOptionalWindowManager();
  const evidence = visibleEvidence(skill);

  return (
    <Box sx={{ p: 2, width: 340, maxWidth: "calc(100vw - 32px)" }} role="dialog" aria-label={`Evidence for ${skill.name}`}>
      <Typography component="h3" sx={{ fontWeight: 700, fontSize: 16, color: tokens.accent }}>
        {skill.name}
      </Typography>
      <Typography sx={{ fontSize: 13, color: "rgba(255,255,255,0.7)", mb: 1.5 }}>
        {evidence.length === 0 ? "Nothing on this site proves this one yet." : `Proven by ${evidence.length} item${evidence.length === 1 ? "" : "s"} on this site`}
      </Typography>
      <Stack sx={{ gap: 1.5 }}>
        {GROUPS.map((g) => {
          const items = evidence.filter((e) => e.type === g.type);
          if (items.length === 0) return null;
          return (
            <Box key={g.type}>
              <Typography sx={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.6, color: "rgba(255,255,255,0.55)", mb: 0.5 }}>
                {g.label}
              </Typography>
              <Stack sx={{ gap: 0.5 }}>
                {items.map((e) => {
                  const title = evidenceTitle(e)!;
                  const label = e.via ? `${title} (as ${e.via})` : title;
                  return wm ? (
                    <ButtonBase
                      key={`${e.type}-${e.id}`}
                      onClick={() => {
                        wm.run({ type: "open_evidence", kind: e.type, id: e.id });
                        onClose();
                      }}
                      sx={evidenceSx}
                    >
                      {label} <span aria-hidden="true">↗</span>
                    </ButtonBase>
                  ) : (
                    // Phones have no windows: jump to the section instead.
                    <ButtonBase key={`${e.type}-${e.id}`} component="a" href={`#${g.section}`} onClick={onClose} sx={evidenceSx}>
                      {label} <span aria-hidden="true">↓</span>
                    </ButtonBase>
                  );
                })}
              </Stack>
            </Box>
          );
        })}
      </Stack>
      <Button size="small" onClick={onClose} sx={{ mt: 1.5, ml: -0.5 }}>
        Close
      </Button>
    </Box>
  );
}

const evidenceSx = {
  justifyContent: "flex-start",
  textAlign: "left",
  gap: 0.75,
  px: 1.25,
  py: 0.75,
  borderRadius: 1,
  fontSize: 14,
  bgcolor: "rgba(255,255,255,0.06)",
  "&:hover, &.Mui-focusVisible": { bgcolor: "rgba(255,255,255,0.14)" },
} as const;

export function SkillsSection({ highlight }: { highlight?: string }) {
  const uid = useId();
  const [open, setOpen] = useState<{ el: HTMLElement; skill: Skill } | null>(null);
  return (
    <>
      <Typography sx={{ mb: 2, fontSize: 14, color: "rgba(255,255,255,0.75)" }}>The number on each skill counts the projects, jobs and certifications that prove it. Click a skill to see them.</Typography>
      <Box
        sx={{
          display: "grid",
          gap: 3,
          // Sized from the space the grid has (a window is narrower than the screen), not the viewport.
          gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 220px), 1fr))",
        }}
      >
        {skillCategories.map((cat) => (
          <Box
            key={cat.id}
            component="section"
            aria-labelledby={`${uid}-${cat.id}`}
            sx={{ p: 2, borderRadius: 2, bgcolor: "rgba(50,50,50,0.55)" }}
          >
            <Typography id={`${uid}-${cat.id}`} component="h3" variant="subtitle1" sx={{ color: tokens.accent, fontWeight: 600, mb: 1.5 }}>
              {cat.label}
            </Typography>
            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
              {skills
                .filter((s) => s.category === cat.id)
                .map((s) => (
                  <SkillChip key={s.id} skill={s} highlight={highlight} onOpen={(el, skill) => setOpen({ el, skill })} />
                ))}
            </Stack>
          </Box>
        ))}
      </Box>
      <Popover
        open={Boolean(open)}
        anchorEl={open?.el}
        onClose={() => setOpen(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { bgcolor: "rgba(36,36,36,0.97)", backdropFilter: "blur(12px)", border: `1px solid ${tokens.border}`, color: "#fff" } } }}
      >
        {open && <EvidencePanel skill={open.skill} onClose={() => setOpen(null)} />}
      </Popover>
    </>
  );
}
