"use client";
import { Box } from "@mui/material";
import dynamic from "next/dynamic";
import { useEffect, useState, type CSSProperties } from "react";
import { windowApps } from "@/lib/apps";
import { asset } from "@/lib/asset";
import { CHAT_API_URL } from "@/lib/copilot";
import { profile } from "@/lib/content";
import { copilotNudge, DEFAULT_ROLE, type Role } from "@/lib/roles";
import { tokens } from "@/theme/theme";
import { BootScreen, LockCover } from "./BootScreen";
import { DesktopIcons } from "./DesktopIcons";
import { RoleSwitcher } from "./RoleSwitcher";
import { Taskbar } from "./Taskbar";
import { isFirstVisit, isLockedAtLoad, setRole, useRole } from "./useRole";
import { useWindowManager, WindowManagerProvider } from "./WindowManager";

// Window frames, the lock screen and the start menu are not needed for first paint:
// load them on demand (and preload windows when the browser is idle).
const loadAppWindow = () => import("./AppWindow").then((m) => m.AppWindow);
const AppWindow = dynamic(loadAppWindow, { ssr: false });
const loadLockScreen = () => import("./LockScreen").then((m) => m.LockScreen);
const LockScreen = dynamic(loadLockScreen, { ssr: false });
const CopilotPanel = dynamic(() => import("./CopilotPanel").then((m) => m.CopilotPanel), { ssr: false });

const NUDGE_DELAY_MS = 1500;
const NUDGE_SHOW_MS = 12000;

const BOOT_MS = 1200;

/**
 * The column the welcome card floats in: the right edge, from the top down to just
 * above the taskbar. Clicks pass through to the desktop except on the card itself.
 */
const welcomeColumnSx = {
  position: "absolute",
  right: 24,
  top: 0,
  bottom: tokens.taskbarHeight + 24,
  width: "30vw",
  minWidth: 300,
  maxWidth: "calc(100vw - 48px)",
  display: "flex",
  flexDirection: "column",
  pointerEvents: "none",
} as const;

/**
 * Above the card: half the screen when there is room. It gives way first on short
 * screens (an iPad on its side), so the card moves up instead of going under the
 * taskbar; only if the card still does not fit does it scroll inside itself.
 */
const welcomeSpacerSx = { flex: "0 1000 50vh", minHeight: 64 } as const;

const cardSx = {
  flex: "0 1 auto",
  minHeight: 0,
  overflowY: "auto",
  pointerEvents: "auto",
  p: 3,
  borderRadius: "50px",
  bgcolor: "rgba(0,0,0,0.25)",
  backdropFilter: "blur(5px)",
  color: "#fff",
} as const;

/**
 * One card per role, both in the server HTML; globals.css shows the one matching
 * <html data-role>, so the right text is there from the first paint.
 */
/** "Roshan's OS": the desktop, named after its owner. */
const osName = `${profile.name.split(/\s+/)[0]}'s OS`;

/** Both views' welcome cards share one style. */
const welcomeSx = { ...cardSx, borderRadius: "24px", fontWeight: 500, fontSize: 18, lineHeight: 1.5 } as const;

function CreatedWith({ fontSize }: { fontSize: number }) {
  return (
    <span style={{ fontSize }}>
      Created With <span aria-label="love">❤️</span> &amp; <span aria-label="coffee">☕</span>
    </span>
  );
}

function WelcomeCard() {
  return (
    <Box sx={welcomeColumnSx}>
      <Box sx={welcomeSpacerSx} />
      <Box data-for-role="explorer" sx={welcomeSx}>
        <p style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Hi! You&apos;re signed in as Explorer on {osName}.</p>
        <p style={{ margin: "8px 0 0" }}>
          Feel free to roam around! <span aria-hidden="true">😄</span>
        </p>
        <p style={{ margin: "12px 0 0" }}>
          <CreatedWith fontSize={14} />
        </p>
      </Box>
      <Box data-for-role="recruiter" sx={welcomeSx}>
        <p style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Welcome! You&apos;re signed in as Recruiter on {osName}.</p>
        <p style={{ margin: "8px 0 0" }}>
          Experience, Projects and Skills are on the desktop. The résumé and contact links are in the Start menu.
        </p>
        <p style={{ margin: "12px 0 0" }}>
          <CreatedWith fontSize={14} />
        </p>
      </Box>
    </Box>
  );
}

function WindowLayer() {
  const { state } = useWindowManager();
  // Stacking order from rank, not raw z, so z-index stays small and below menus.
  const rank = new Map([...state.windows].sort((a, b) => a.z - b.z).map((w, i) => [w.id, i]));
  return (
    <>
      {state.windows.map((w) => (
        <AppWindow key={w.id} app={windowApps[w.id]} win={w} zIndex={10 + (rank.get(w.id) ?? 0)} />
      ))}
    </>
  );
}

type Phase = "desktop" | "boot" | "lock";

/**
 * Roshan's Assistant's taskbar button and panel. To get noticed: a hint bubble on every
 * page load, and a pulsing button with a "new" badge until the visitor first opens it.
 */
function useCopilot(role: Role | null, onDesktop: boolean) {
  const [open, setOpen] = useState(false);
  // The panel stays mounted after the first open so the conversation survives closing it.
  const [mounted, setMounted] = useState(false);
  const [nudge, setNudge] = useState(false);
  // On every page load, until the visitor opens it.
  const [attention, setAttention] = useState(true);

  useEffect(() => {
    if (!CHAT_API_URL || !role || !onDesktop) return;
    const show = window.setTimeout(() => setNudge(true), NUDGE_DELAY_MS);
    const hide = window.setTimeout(() => setNudge(false), NUDGE_DELAY_MS + NUDGE_SHOW_MS);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [role, onDesktop]);

  const toggle = () => {
    setNudge(false);
    setAttention(false);
    setMounted(true);
    setOpen((o) => !o);
  };

  return { open, mounted, nudge, attention, toggle, close: () => setOpen(false), dismissNudge: () => setNudge(false) };
}

export function Desktop() {
  const role = useRole();
  const [phase, setPhase] = useState<Phase>("desktop");
  // The lock screen stays mounted until its exit transition ends, so it can slide away.
  const [lockMounted, setLockMounted] = useState(false);
  // On page load the lock screen replaces a look-alike cover, so it appears without sliding in.
  const [instantLock, setInstantLock] = useState(false);
  const copilot = useCopilot(role, phase === "desktop");

  // Every desktop-width visit starts locked (flagged before paint by roleBootScript).
  // The first visit plays the boot first; later visits open the lock screen with
  // the last role marked. Decided after mount so the server HTML (and search
  // engines) see the content.
  useEffect(() => {
    if (!isLockedAtLoad()) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    if (isFirstVisit()) {
      setPhase("boot");
    } else {
      setInstantLock(true);
      setLockMounted(true);
      setPhase("lock");
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (phase !== "boot") return;
    void loadLockScreen();
    const next = () => {
      setLockMounted(true);
      setPhase("lock");
    };
    // Counted from navigation start: the boot covers the page from first paint, so a
    // slow load never adds to it.
    const id = window.setTimeout(next, Math.max(0, BOOT_MS - performance.now()));
    window.addEventListener("pointerdown", next);
    window.addEventListener("keydown", next);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("pointerdown", next);
      window.removeEventListener("keydown", next);
    };
  }, [phase]);

  useEffect(() => {
    const preload = () => void loadAppWindow();
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(preload, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(preload, 2000);
    return () => clearTimeout(id);
  }, []);

  function openLock() {
    setInstantLock(false);
    setLockMounted(true);
    setPhase("lock");
  }

  const pick = (r: Role) => {
    setRole(r);
    setPhase("desktop");
  };

  return (
    <WindowManagerProvider>
      <Box
        component="main"
        className="desktop-wallpaper"
        style={
          {
            "--wallpaper-explorer": `url("${asset("/images/desktop-bg.webp")}")`,
            "--wallpaper-recruiter": `url("${asset("/images/recruiter-bg.svg")}")`,
          } as CSSProperties
        }
        sx={{
          position: "fixed",
          inset: 0,
          overflow: "hidden",
          pb: `${tokens.taskbarHeight}px`,
        }}
      >
        <h1 className="visually-hidden">{profile.name} — Portfolio desktop</h1>
        <RoleSwitcher />
        <WelcomeCard />
        <DesktopIcons />
        <WindowLayer />
      </Box>
      <Taskbar
        onLock={openLock}
        copilot={
          CHAT_API_URL
            ? {
                open: copilot.open,
                onToggle: copilot.toggle,
                nudge: copilot.nudge ? copilotNudge[role ?? DEFAULT_ROLE] : null,
                attention: copilot.attention,
                onDismissNudge: copilot.dismissNudge,
              }
            : undefined
        }
      />
      {copilot.mounted && <CopilotPanel open={copilot.open} role={role ?? DEFAULT_ROLE} onClose={copilot.close} />}
      <LockCover />
      <BootScreen />
      {lockMounted && (
        <LockScreen open={phase === "lock"} current={role} instant={instantLock} onPick={pick} onExited={() => setLockMounted(false)} />
      )}
    </WindowManagerProvider>
  );
}
