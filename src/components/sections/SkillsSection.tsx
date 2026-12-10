"use client";
import { Avatar, Box, Chip, Stack, Typography } from "@mui/material";
import { useId } from "react";
import { skillCategories, skills } from "@/lib/content";
import type { Skill } from "@/lib/types";
import { asset } from "@/lib/asset";
import { tokens } from "@/theme/theme";
import { useHighlight } from "./shared";

function SkillChip({ skill, highlight }: { skill: Skill; highlight?: string }) {
  const { ref, active, sx } = useHighlight<HTMLDivElement>(skill.id, highlight);
  return (
    <Chip
      ref={ref}
      aria-current={active ? "true" : undefined}
      label={skill.name}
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
        // Letter fallback for skills without an icon (MUI otherwise greys it out).
        "& .MuiChip-avatar": { color: "#000", bgcolor: "#fff", fontWeight: 700 },
        ...sx,
      }}
    />
  );
}

export function SkillsSection({ highlight }: { highlight?: string }) {
  const uid = useId();
  return (
    <Box
      sx={{
        display: "grid",
        gap: 3,
        gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(5, 1fr)" },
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
                <SkillChip key={s.id} skill={s} highlight={highlight} />
              ))}
          </Stack>
        </Box>
      ))}
    </Box>
  );
}
