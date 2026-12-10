"use client";
import PowerSettingsNewIcon from "@mui/icons-material/PowerSettingsNew";
import SearchIcon from "@mui/icons-material/Search";
import { Avatar, Box, ButtonBase, IconButton, InputAdornment, Popover, Stack, TextField, Typography } from "@mui/material";
import { useState } from "react";
import { pinnedLinks, recommendedLinks, windowApps, type LinkApp, type WindowApp } from "@/lib/apps";
import { asset } from "@/lib/asset";
import { profile } from "@/lib/content";
import { tokens } from "@/theme/theme";
import { useWindowManager } from "./WindowManager";

type Entry = WindowApp | LinkApp;

const searchable: Entry[] = [...Object.values(windowApps), ...pinnedLinks, ...recommendedLinks].filter(
  (e, i, all) => all.findIndex((x) => x.id === e.id) === i,
);

function Tile({ entry, onOpen, variant }: { entry: Entry; onOpen: (e: Entry) => void; variant: "tile" | "row" }) {
  const linkProps =
    entry.kind === "link" ? { component: "a" as const, href: entry.url, target: "_blank", rel: "noopener noreferrer" } : {};
  return (
    <ButtonBase
      {...linkProps}
      onClick={() => onOpen(entry)}
      sx={{
        borderRadius: 1,
        color: "#fff",
        "&:hover, &.Mui-focusVisible": { bgcolor: "rgba(255,255,255,0.1)" },
        ...(variant === "tile"
          ? { flexDirection: "column", gap: 1, width: 96, height: 84 }
          : { justifyContent: "flex-start", gap: 2, px: 2, py: 1, width: "100%" }),
      }}
    >
      <img src={asset(entry.icon)} alt="" width={30} height={30} />
      {variant === "tile" ? (
        <Typography variant="caption">{entry.title}</Typography>
      ) : (
        <Stack sx={{ alignItems: "flex-start" }}>
          <Typography variant="caption">{entry.title}</Typography>
          {entry.kind === "link" && entry.subtext && (
            <Typography variant="caption" sx={{ color: "#ddd" }}>
              {entry.subtext}
            </Typography>
          )}
        </Stack>
      )}
    </ButtonBase>
  );
}

export function StartMenu({
  anchorEl,
  onClose,
  onLock,
}: {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  onLock: () => void;
}) {
  const { dispatch } = useWindowManager();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const results = q ? searchable.filter((e) => e.title.toLowerCase().includes(q)) : [];

  function open(entry: Entry) {
    if (entry.kind === "window") dispatch({ type: "open", id: entry.id });
    setQuery("");
    onClose();
  }

  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: "top", horizontal: "center" }}
      transformOrigin={{ vertical: "bottom", horizontal: "center" }}
      slotProps={{ paper: { sx: { bgcolor: "transparent", boxShadow: "none", mt: -1 } } }}
    >
      <Stack
        component="section"
        aria-label="Start menu"
        sx={{ width: { xs: "94vw", sm: 560 }, maxHeight: "80vh", border: `1px solid ${tokens.border}`, borderRadius: 1.5, overflow: "hidden" }}
      >
        <Box sx={{ p: 3, flex: 1, overflowY: "auto", bgcolor: `${tokens.panel}F7`, backdropFilter: "blur(8px)" }}>
          <TextField
            fullWidth
            size="small"
            variant="filled"
            hiddenLabel
            placeholder="Search apps and links"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            slotProps={{
              htmlInput: { "aria-label": "Search apps and links" },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ mb: 3 }}
          />
          {q ? (
            <Stack>
              {results.length === 0 && <Typography variant="body2">No results for “{query}”.</Typography>}
              {results.map((e) => (
                <Tile key={e.id} entry={e} onOpen={open} variant="row" />
              ))}
            </Stack>
          ) : (
            <>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Pinned
              </Typography>
              <Stack direction="row" sx={{ flexWrap: "wrap", mb: 3 }}>
                {pinnedLinks.map((e) => (
                  <Tile key={e.id} entry={e} onOpen={open} variant="tile" />
                ))}
              </Stack>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Recommended
              </Typography>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 0.5 }}>
                {recommendedLinks.map((e) => (
                  <Tile key={e.id} entry={e} onOpen={open} variant="row" />
                ))}
              </Box>
            </>
          )}
        </Box>
        <Stack
          direction="row"
         
         
          sx={{ alignItems: "center", justifyContent: "space-between", px: 4, height: 60, bgcolor: tokens.titleBar, borderTop: `1px solid ${tokens.border}` }}
        >
          <Stack direction="row" sx={{ alignItems: "center", gap: 1.5 }}>
            <Avatar sx={{ width: 30, height: 30 }} alt="" />
            <Typography>{profile.name.split(" ")[0]}</Typography>
          </Stack>
          <IconButton
            size="small"
            aria-label="Lock"
            onClick={() => {
              onClose();
              onLock();
            }}
          >
            <PowerSettingsNewIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Stack>
    </Popover>
  );
}
