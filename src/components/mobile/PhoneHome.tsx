"use client";
import DescriptionIcon from "@mui/icons-material/Description";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import { Box, Button, ButtonBase, Typography } from "@mui/material";
import type { CSSProperties, ReactNode } from "react";
import type { LinkApp, WindowApp } from "@/lib/apps";
import { asset } from "@/lib/asset";
import { profile } from "@/lib/content";
import { PHONE_ASSISTANT_ICON, phoneDock, phoneGrid, phoneWallpaperVars, type PhoneScreen } from "@/lib/phone";
import { phoneWidgetLine, ROLES, roleCopy } from "@/lib/roles";
import { tokens } from "@/theme/theme";
import { ProfileAvatar } from "@/components/desktop/ProfileAvatar";

const glass = {
  bgcolor: "rgba(28,28,30,0.42)",
  backdropFilter: "blur(24px) saturate(160%)",
  WebkitBackdropFilter: "blur(24px) saturate(160%)",
  border: "1px solid rgba(255,255,255,0.16)",
} as const;

const ICON = 60;

/** The rounded-square tile every app icon sits on. */
function IconTile({ src, size = ICON, badge, orb }: { src: string; size?: number; badge?: boolean; orb?: boolean }) {
  const inner = Math.round(size * (orb ? 0.86 : 0.64));
  return (
    <Box
      aria-hidden="true"
      sx={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: `${Math.round(size * 0.23)}px`,
        display: "grid",
        placeItems: "center",
        background: orb ? "radial-gradient(circle at 50% 40%, #1a1d33 0%, #000 75%)" : "linear-gradient(180deg, #ffffff 0%, #e8edf4 100%)",
        boxShadow: orb ? "0 4px 12px rgba(0,0,0,0.25), 0 0 14px rgba(139,92,255,0.45)" : "0 4px 12px rgba(0,0,0,0.25)",
      }}
    >
      <Box
        component="img"
        src={asset(src)}
        alt=""
        width={inner}
        height={inner}
        // The orb's colours swirl slowly; still for reduced motion.
        sx={
          orb
            ? {
                animation: "orbSwirl 9s linear infinite",
                "@keyframes orbSwirl": { from: { transform: "rotate(0deg)" }, to: { transform: "rotate(360deg)" } },
                "@media (prefers-reduced-motion: reduce)": { animation: "none" },
              }
            : { objectFit: "contain" }
        }
      />
      {badge && (
        <Box
          sx={{
            position: "absolute",
            top: -6,
            right: -6,
            minWidth: 22,
            height: 22,
            px: 0.5,
            borderRadius: 11,
            bgcolor: "#ff3b30",
            color: "#fff",
            fontSize: 13,
            fontWeight: 700,
            display: "grid",
            placeItems: "center",
            border: "2px solid rgba(255,255,255,0.9)",
          }}
        >
          1
        </Box>
      )}
    </Box>
  );
}

const tileSx = {
  flexDirection: "column",
  justifyContent: "flex-start",
  alignSelf: "start",
  gap: 0.75,
  borderRadius: 2,
  color: "#fff",
  transition: "transform 120ms",
  "&:active": { transform: "scale(0.92)" },
  "&.Mui-focusVisible": { outline: "2px solid #fff", outlineOffset: 2 },
} as const;

/** A home screen or dock app: a window app opens full screen, a link opens a new tab. */
function AppTile({ app, onOpen, label = true }: { app: WindowApp | LinkApp; onOpen: (s: PhoneScreen) => void; label?: boolean }) {
  const name = (
    <Typography
      component="span"
      sx={
        label
          ? { fontSize: 12, fontWeight: 500, textShadow: "0 1px 3px rgba(0,0,0,0.6)", maxWidth: 84, lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }
          : { display: "none" }
      }
    >
      {app.title}
    </Typography>
  );
  if (app.kind === "window") {
    return (
      <ButtonBase onClick={() => onOpen({ app: app.id })} aria-label={label ? undefined : app.title} sx={tileSx}>
        <IconTile src={app.icon} />
        {name}
      </ButtonBase>
    );
  }
  return (
    <ButtonBase
      component="a"
      href={app.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${app.title} (opens in a new tab)`}
      sx={tileSx}
    >
      <IconTile src={app.icon} />
      {name}
    </ButtonBase>
  );
}

function ProfileWidget({ onSwitchView }: { onSwitchView: () => void }) {
  return (
    <Box component="header" sx={{ ...glass, borderRadius: "26px", p: 2, color: "#fff" }}>
      <Box sx={{ display: "flex", gap: 1.75, alignItems: "center" }}>
        <ProfileAvatar size={64} />
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h1" sx={{ fontSize: 21, fontWeight: 700, lineHeight: 1.2 }}>
            {profile.name}
          </Typography>
          {profile.headline && <Typography sx={{ fontSize: 14, color: tokens.accent, lineHeight: 1.3, mt: 0.25 }}>{profile.headline}</Typography>}
        </Box>
      </Box>
      {/* One line per view, both in the HTML; CSS shows the one for <html data-role>. */}
      {ROLES.map((r) => (
        <Typography key={r} data-for-role={r} sx={{ mt: 1.5, fontSize: 14.5, opacity: 0.92 }}>
          {phoneWidgetLine[r]}
        </Typography>
      ))}
      <Box sx={{ display: "flex", gap: 1, mt: 1.5, flexWrap: "wrap" }}>
        <Button
          variant="contained"
          size="small"
          startIcon={<DescriptionIcon />}
          href={profile.resume.url}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ borderRadius: 5 }}
        >
          Résumé
        </Button>
        <Button
          size="small"
          color="inherit"
          startIcon={<SwapHorizIcon />}
          onClick={onSwitchView}
          sx={{ borderRadius: 5, bgcolor: "rgba(255,255,255,0.12)" }}
        >
          {ROLES.map((r) => (
            <span key={r} data-for-role={r}>
              {roleCopy[r].label} view
            </span>
          ))}
        </Button>
      </Box>
    </Box>
  );
}

/**
 * The hint that pops up over the Assistant's dock icon. The icon is the dock's
 * first, so the bubble starts at its left edge (a centred one would run off screen)
 * and its tail points down at the icon.
 */
function Nudge({ text, onOpen, onDismiss }: { text: string; onOpen: () => void; onDismiss: () => void }) {
  return (
    <Box
      role="status"
      sx={{
        position: "absolute",
        bottom: "calc(100% + 14px)",
        left: -4,
        display: "flex",
        alignItems: "center",
        gap: 0.25,
        pl: 1.75,
        pr: 0.5,
        py: 0.75,
        whiteSpace: "nowrap",
        borderRadius: "18px",
        bgcolor: "rgba(255,255,255,0.96)",
        color: "#111",
        boxShadow: "0 8px 24px rgba(0,0,0,0.35), 0 0 18px rgba(139,92,255,0.35)",
        transformOrigin: "34px 100%",
        animation: "phoneNudgeIn 420ms cubic-bezier(.2,1.4,.4,1) both",
        "@keyframes phoneNudgeIn": {
          from: { opacity: 0, transform: "translateY(10px) scale(0.85)" },
          to: { opacity: 1, transform: "none" },
        },
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
        "&::after": {
          content: '""',
          position: "absolute",
          top: "100%",
          left: 28,
          border: "7px solid transparent",
          borderTopColor: "rgba(255,255,255,0.96)",
        },
      }}
    >
      <ButtonBase onClick={onOpen} sx={{ fontSize: 14, fontWeight: 600, fontFamily: "inherit" }}>
        {text}
      </ButtonBase>
      <ButtonBase aria-label="Dismiss" onClick={onDismiss} sx={{ px: 0.75, py: 0.25, fontSize: 18, lineHeight: 1, color: "#666", borderRadius: 2 }}>
        ×
      </ButtonBase>
    </Box>
  );
}

/**
 * The phone's home screen: a profile widget, the app grid and a dock. Role-specific
 * wallpaper is .phone-wallpaper (globals.css), shared with the lock screen.
 */
export function PhoneHome({
  onOpen,
  onSwitchView,
  assistant,
  inert,
}: {
  onOpen: (s: PhoneScreen) => void;
  onSwitchView: () => void;
  /** The Assistant's dock icon, when the chat API is configured, and its hint bubble. */
  assistant?: { attention: boolean; nudge: string | null; onDismissNudge: () => void };
  inert: boolean;
}) {
  const dock: ReactNode[] = [];
  if (assistant) {
    const openAssistant = () => onOpen({ app: "assistant" });
    dock.push(
      <Box key="assistant" sx={{ position: "relative", display: "flex" }}>
        <ButtonBase
          onClick={openAssistant}
          aria-label={assistant.attention ? "Roshan's Assistant, new" : "Roshan's Assistant"}
          sx={tileSx}
        >
          <IconTile src={PHONE_ASSISTANT_ICON} badge={assistant.attention} orb />
        </ButtonBase>
        {assistant.nudge && <Nudge text={assistant.nudge} onOpen={openAssistant} onDismiss={assistant.onDismissNudge} />}
      </Box>,
    );
  }
  phoneDock.forEach((app) => dock.push(<AppTile key={app.id} app={app} onOpen={onOpen} label={false} />));

  return (
    <Box
      inert={inert}
      sx={{
        position: "relative",
        minHeight: "100dvh",
        px: 2.5,
        pt: "max(20px, env(safe-area-inset-top))",
        pb: "calc(120px + env(safe-area-inset-bottom))",
      }}
    >
      {/* A fixed layer rather than background-attachment: fixed, which iOS Safari ignores. */}
      <Box
        aria-hidden="true"
        className="phone-wallpaper"
        style={phoneWallpaperVars(asset) as CSSProperties}
        sx={{ position: "fixed", inset: 0, zIndex: 0 }}
      />
      <Box sx={{ position: "relative", zIndex: 1, maxWidth: 480, mx: "auto" }}>
        <ProfileWidget onSwitchView={onSwitchView} />
        <Box
          component="nav"
          aria-label="Apps"
          sx={{ mt: 3.5, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", rowGap: 3, columnGap: 1, justifyItems: "center" }}
        >
          {phoneGrid.map((app) => (
            <AppTile key={app.id} app={app} onOpen={onOpen} />
          ))}
        </Box>
      </Box>

      <Box
        component="nav"
        aria-label="Dock"
        sx={{
          ...glass,
          position: "fixed",
          left: "50%",
          transform: "translateX(-50%)",
          bottom: "max(10px, env(safe-area-inset-bottom))",
          width: "calc(100% - 20px)",
          maxWidth: 460,
          borderRadius: "32px",
          py: 1.75,
          display: "flex",
          justifyContent: "space-around",
          zIndex: 10,
        }}
      >
        {dock}
      </Box>
    </Box>
  );
}
