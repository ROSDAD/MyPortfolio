"use client";
import DescriptionIcon from "@mui/icons-material/Description";
import { Box, Button, Chip, Container, Stack, Typography } from "@mui/material";
import { taskbarLinks, windowApps, WINDOW_APP_IDS } from "@/lib/apps";
import { asset } from "@/lib/asset";
import { profile } from "@/lib/content";
import { tokens } from "@/theme/theme";
import { renderSection } from "@/components/sections";

/** Mobile / small-tablet layout: the same content as the desktop windows, stacked and readable. */
const ORDER = ["experience", "projects", "skills", "education", "certifications", "activities", "contact"] as const;

export function MobileLayout() {
  return (
    <Box
      component="main"
      sx={{
        minHeight: "100dvh",
        color: "#fff",
        backgroundImage: `linear-gradient(rgba(18,18,18,0.82), rgba(18,18,18,0.92)), url("${asset("/images/desktop-bg.webp")}")`,
        backgroundSize: "cover",
        backgroundAttachment: "fixed",
        backgroundPosition: "center",
      }}
    >
      <Container maxWidth="md" sx={{ py: 5 }}>
        <Box component="header" sx={{ textAlign: "center", mb: 4 }}>
          <Typography component="h1" variant="h3" sx={{ fontWeight: 700 }}>
            {profile.name}
          </Typography>
          {profile.headline && <Typography sx={{ color: tokens.accent, mt: 1 }}>{profile.headline}</Typography>}
          {profile.summary && <Typography sx={{ mt: 2 }}>{profile.summary}</Typography>}
          <Stack direction="row" sx={{ justifyContent: "center", flexWrap: "wrap", gap: 1.5, mt: 3 }}>
            <Button
              variant="contained"
              startIcon={<DescriptionIcon />}
              href={profile.resume.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Resume
            </Button>
            <Button variant="outlined" color="inherit" href={`mailto:${profile.contact.email}`}>
              Email
            </Button>
          </Stack>
          <Stack direction="row" sx={{ justifyContent: "center", gap: 1, mt: 2 }}>
            {taskbarLinks.map((l) => (
              <Box
                key={l.id}
                component="a"
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${l.title} (opens in a new tab)`}
                sx={{ display: "inline-flex", p: 1, borderRadius: 1, "&:hover": { bgcolor: "rgba(255,255,255,0.12)" } }}
              >
                <img src={asset(l.icon)} alt="" width={28} height={28} />
              </Box>
            ))}
          </Stack>
        </Box>

        <Box component="nav" aria-label="Sections" sx={{ mb: 4 }}>
          <Stack direction="row" sx={{ justifyContent: "center", flexWrap: "wrap", gap: 1 }}>
            {ORDER.map((id) => (
              <Chip key={id} component="a" href={`#${id}`} clickable label={windowApps[id].title} />
            ))}
          </Stack>
        </Box>

        {ORDER.map((id) => (
          <Box
            key={id}
            component="section"
            id={id}
            aria-labelledby={`${id}-heading`}
            sx={{ mb: 6, scrollMarginTop: 16 }}
          >
            <Stack direction="row" sx={{ alignItems: "center", gap: 1.5, mb: 2 }}>
              <img src={asset(windowApps[id].icon)} alt="" width={26} height={26} loading="lazy" />
              <Typography id={`${id}-heading`} component="h2" variant="h4" sx={{ color: tokens.accent, fontWeight: 600 }}>
                {windowApps[id].title}
              </Typography>
            </Stack>
            {renderSection(id)}
          </Box>
        ))}
      </Container>
    </Box>
  );
}

// Compile-time check that the mobile layout shows every window app.
const _allShown: (typeof WINDOW_APP_IDS)[number] extends (typeof ORDER)[number] ? true : never = true;
void _allShown;
