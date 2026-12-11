"use client";
import { Box, ButtonBase, Dialog, Slide, Typography } from "@mui/material";
import { useId, type ReactElement } from "react";
import type { TransitionProps } from "@mui/material/transitions";
import { asset } from "@/lib/asset";
import { profile } from "@/lib/content";
import { DEFAULT_ROLE, lockScreenNote, ROLES, roleCopy, type Role } from "@/lib/roles";
import { ProfileAvatar } from "./ProfileAvatar";
import { formatLongDate, formatTime24, useNow } from "./useNow";

/** The lock screen slides up and away on unlock. */
function SlideDown(props: TransitionProps & { children: ReactElement }) {
  return <Slide direction="down" {...props} />;
}

/**
 * Lock screen and role picker: shown on every desktop visit (after the boot on
 * the first one) and from Start → Power. Picking a role unlocks into it; Escape
 * keeps the current role (or the default on a first visit), so no one is ever
 * stuck here. `instant` skips the slide-in when it replaces the page-load cover.
 */
export function LockScreen({
  open,
  current,
  instant,
  onPick,
  onExited,
}: {
  open: boolean;
  current: Role | null;
  instant: boolean;
  onPick: (role: Role) => void;
  onExited: () => void;
}) {
  const now = useNow();
  const titleId = useId();
  const noteId = useId();
  return (
    <Dialog
      fullScreen
      open={open}
      onClose={() => onPick(current ?? DEFAULT_ROLE)}
      aria-labelledby={titleId}
      aria-describedby={noteId}
      slots={{ transition: SlideDown }}
      transitionDuration={instant ? { enter: 0, exit: 300 } : undefined}
      slotProps={{ transition: { onExited } }}
    >
      <Box
        sx={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          py: "8vh",
          px: 3,
          color: "#fff",
          backgroundImage: `linear-gradient(rgba(0,0,0,0.25), rgba(0,0,0,0.45)), url("${asset("/images/lockscreen.webp")}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          textShadow: "0 2px 8px rgba(0,0,0,0.5)",
        }}
      >
        <Box sx={{ textAlign: "center" }}>
          <Typography sx={{ fontSize: { xs: 64, md: 96 }, fontWeight: 600, lineHeight: 1 }}>{now ? formatTime24(now) : " "}</Typography>
          <Typography sx={{ fontSize: { xs: 18, md: 24 }, fontWeight: 500 }}>{now ? formatLongDate(now) : " "}</Typography>
        </Box>

        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, maxWidth: 640, textAlign: "center" }}>
          <ProfileAvatar size={112} />
          <Typography id={titleId} component="h2" sx={{ fontSize: 30, fontWeight: 600 }}>
            {profile.name}
          </Typography>
          <Typography id={noteId} sx={{ fontSize: 17, fontWeight: 500, opacity: 0.95 }}>
            {lockScreenNote}
          </Typography>
          <Box role="group" aria-label="Choose your view" sx={{ display: "flex", gap: 2, mt: 1, flexWrap: "wrap", justifyContent: "center" }}>
            {ROLES.map((role) => {
              const selected = role === current;
              return (
                <ButtonBase
                  key={role}
                  onClick={() => onPick(role)}
                  autoFocus={role === (current ?? ROLES[0])}
                  aria-describedby={`${noteId}-${role}`}
                  sx={{
                    width: 230,
                    p: 2,
                    borderRadius: 3,
                    flexDirection: "column",
                    alignItems: "flex-start",
                    justifyContent: "flex-start",
                    textAlign: "left",
                    gap: 0.5,
                    color: "#fff",
                    bgcolor: selected ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.35)",
                    border: "1px solid",
                    borderColor: selected ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.3)",
                    backdropFilter: "blur(10px)",
                    transition: "background-color 150ms, transform 150ms",
                    "&:hover, &.Mui-focusVisible": { bgcolor: "rgba(255,255,255,0.25)", transform: "translateY(-2px)" },
                  }}
                >
                  <Typography component="span" sx={{ fontSize: 20, fontWeight: 600 }}>
                    {roleCopy[role].label}
                    {selected && (
                      <Typography component="span" sx={{ fontSize: 13, fontWeight: 500, opacity: 0.8, ml: 1 }}>
                        current
                      </Typography>
                    )}
                  </Typography>
                  <Typography component="span" id={`${noteId}-${role}`} sx={{ fontSize: 14, fontWeight: 500, opacity: 0.9, textShadow: "none" }}>
                    {roleCopy[role].pitch}
                  </Typography>
                </ButtonBase>
              );
            })}
          </Box>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1, opacity: 0.85 }}>
          <img src={asset("/icons/system/signin.webp")} alt="" width={22} height={22} />
          <Typography sx={{ fontSize: 15, fontWeight: 500 }}>Pick a view to sign in</Typography>
        </Box>
      </Box>
    </Dialog>
  );
}
