"use client";
import { Box } from "@mui/material";
import dynamic from "next/dynamic";
import { useEffect, useState, type CSSProperties } from "react";
import { windowApps } from "@/lib/apps";
import { asset } from "@/lib/asset";
import { profile } from "@/lib/content";
import type { Role } from "@/lib/roles";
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

const BOOT_MS = 1200;

const cardSx = {
  position: "absolute",
  right: 24,
  top: "50vh",
  width: "30vw",
  minWidth: 300,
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
function WelcomeCard() {
  return (
    <>
      <Box data-for-role="explorer" sx={{ ...cardSx, fontFamily: "Merriweather, Georgia, serif", fontWeight: 700, fontSize: 22 }}>
        <p style={{ margin: 0 }}>
          Hi! You&apos;re Now Signed In As <br />
          <u style={{ fontSize: 25 }}>{profile.name}</u>. <br />
          Feel Free To Roam Around! <span aria-hidden="true">😄</span>
          <br />
          <br />
          <span style={{ fontSize: 15 }}>
            Created With <span aria-label="love">❤️</span> &amp; <span aria-label="coffee">☕</span>
          </span>
        </p>
      </Box>
      <Box data-for-role="recruiter" sx={{ ...cardSx, borderRadius: "24px", fontWeight: 500, fontSize: 18, lineHeight: 1.5 }}>
        <p style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Welcome, thanks for stopping by.</p>
        <p style={{ margin: "8px 0 0" }}>
          Experience, Projects and Skills are on the desktop. The résumé and contact links are in the Start menu.
        </p>
      </Box>
    </>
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

export function Desktop() {
  const role = useRole();
  const [phase, setPhase] = useState<Phase>("desktop");
  // The lock screen stays mounted until its exit transition ends, so it can slide away.
  const [lockMounted, setLockMounted] = useState(false);
  // On page load the lock screen replaces a look-alike cover, so it appears without sliding in.
  const [instantLock, setInstantLock] = useState(false);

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
      <Taskbar onLock={openLock} />
      <LockCover />
      <BootScreen />
      {lockMounted && (
        <LockScreen open={phase === "lock"} current={role} instant={instantLock} onPick={pick} onExited={() => setLockMounted(false)} />
      )}
    </WindowManagerProvider>
  );
}
