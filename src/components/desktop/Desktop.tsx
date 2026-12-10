"use client";
import { Box } from "@mui/material";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { windowApps } from "@/lib/apps";
import { asset } from "@/lib/asset";
import { profile } from "@/lib/content";
import { tokens } from "@/theme/theme";
import { DesktopIcons } from "./DesktopIcons";
import { Taskbar } from "./Taskbar";
import { useWindowManager, WindowManagerProvider } from "./WindowManager";

// Window frames, the lock screen and the start menu are not needed for first paint:
// load them on demand (and preload windows when the browser is idle).
const loadAppWindow = () => import("./AppWindow").then((m) => m.AppWindow);
const AppWindow = dynamic(loadAppWindow, { ssr: false });
const LockScreen = dynamic(() => import("./LockScreen").then((m) => m.LockScreen), { ssr: false });

function WelcomeCard() {
  return (
    <Box
      sx={{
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
        fontFamily: "Merriweather, Georgia, serif",
        fontWeight: 700,
        fontSize: 22,
      }}
    >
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

export function Desktop() {
  const [locked, setLocked] = useState(false);

  // As on the original site, every visit starts at the lock screen, but only on
  // the desktop layout: the dialog covers the whole page, mobile layout included.
  // Decided after mount so the server HTML (and search engines) see the content.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.matchMedia("(min-width: 900px)").matches) setLocked(true);
  }, []);

  useEffect(() => {
    const preload = () => void loadAppWindow();
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(preload, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(preload, 2000);
    return () => clearTimeout(id);
  }, []);
  return (
    <WindowManagerProvider>
      <Box
        component="main"
        sx={{
          position: "fixed",
          inset: 0,
          overflow: "hidden",
          backgroundImage: `linear-gradient(rgba(0,0,0,0.2), rgba(0,0,0,0.1)), url("${asset("/images/desktop-bg.webp")}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          pb: `${tokens.taskbarHeight}px`,
        }}
      >
        <h1 className="visually-hidden">{profile.name} — Portfolio desktop</h1>
        <WelcomeCard />
        <DesktopIcons />
        <WindowLayer />
      </Box>
      <Taskbar onLock={() => setLocked(true)} />
      {locked && <LockScreen open onUnlock={() => setLocked(false)} />}
    </WindowManagerProvider>
  );
}
