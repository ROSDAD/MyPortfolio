"use client";
import { Box, Card, CardContent, CardMedia, Chip, Link, Stack, Typography } from "@mui/material";
import { listedProjects, projectMatchesTag } from "@/lib/content";
import type { Project } from "@/lib/types";
import { asset } from "@/lib/asset";
import { tokens } from "@/theme/theme";
import { useHighlight } from "./shared";

function ProjectCard({ project, highlight }: { project: Project; highlight?: string }) {
  const { ref, active, sx } = useHighlight<HTMLDivElement>(project.id, highlight);
  return (
    <Card
      ref={ref}
      component="article"
      aria-current={active ? "true" : undefined}
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        bgcolor: "rgba(255,255,255,0.12)",
        backdropFilter: "blur(6px)",
        ...sx,
      }}
    >
      {project.image && (
        <CardMedia
          component="img"
          image={asset(project.image)}
          alt={`${project.title} screenshot`}
          loading="lazy"
          width={720}
          height={405}
          sx={{ width: "100%", height: "auto", aspectRatio: "16 / 9", objectFit: "cover" }}
        />
      )}
      <CardContent sx={{ flex: 1 }}>
        <Typography component="h3" sx={{ color: tokens.accent, fontSize: 17, fontWeight: 600, lineHeight: 1.3, mb: 0.75 }}>
          {project.title}
        </Typography>
        {project.context && (
          <Typography variant="body2" sx={{ mb: 1, fontWeight: 600 }}>
            {project.context}
          </Typography>
        )}
        <Typography variant="body2" sx={{ fontStyle: "italic", fontSize: 13, lineHeight: 1.5 }}>
          {project.stack.join(", ")}
        </Typography>
      </CardContent>
      <Stack direction="row" sx={{ flexWrap: "wrap", columnGap: 1.5, rowGap: 0.5, px: 2, py: 1, fontSize: 14, bgcolor: "rgba(255,255,255,0.08)" }}>
        {project.links.map((l) => (
          <Link key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" color="inherit" sx={{ fontWeight: 600 }}>
            {l.label}
          </Link>
        ))}
      </Stack>
    </Card>
  );
}

export function ProjectsSection({
  highlight,
  filterTag,
  onClearFilter,
}: {
  highlight?: string;
  filterTag?: string;
  onClearFilter?: () => void;
}) {
  const shown = filterTag ? listedProjects.filter((p) => projectMatchesTag(p, filterTag)) : listedProjects;
  return (
    <Box>
      {filterTag && (
        <Stack direction="row" sx={{ alignItems: "center", gap: 1, mb: 2 }} role="status">
          <Typography variant="body2">
            Showing {shown.length} of {listedProjects.length} projects matching
          </Typography>
          <Chip label={filterTag} color="secondary" size="small" onDelete={onClearFilter} />
        </Stack>
      )}
      {shown.length === 0 ? (
        <Typography>No projects match “{filterTag}”.</Typography>
      ) : (
        <Box
          sx={{
            display: "grid",
            gap: 2,
            // Sized from the space the grid has (a window is narrower than the screen), not the viewport.
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))",
          }}
        >
          {shown.map((p) => (
            <ProjectCard key={p.id} project={p} highlight={highlight} />
          ))}
        </Box>
      )}
    </Box>
  );
}
