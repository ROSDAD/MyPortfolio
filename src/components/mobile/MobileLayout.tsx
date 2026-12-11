"use client";
import ArrowBackIosNewIcon from "@mui/icons-material/ArrowBackIosNew";
import { Box, ButtonBase, Typography } from "@mui/material";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { windowApps, WINDOW_APP_IDS, type AppId } from "@/lib/apps";
import { asset } from "@/lib/asset";
import { CHAT_API_URL, COPILOT_OPENED_KEY } from "@/lib/copilot";
import { isPhoneApp, phoneTarget, type PhoneScreen } from "@/lib/phone";
import { copilotNudge, DEFAULT_ROLE } from "@/lib/roles";
import { tokens } from "@/theme/theme";
import { ActionRunnerContext } from "@/components/ActionRunner";
import { lockPhone, usePhoneLocked, useRole } from "@/components/desktop/useRole";
import { renderSection } from "@/components/sections";
import { PhoneHome } from "./PhoneHome";
import { PhoneLockScreen } from "./PhoneLockScreen";

const CopilotPanel = dynamic(() => import("@/components/desktop/CopilotPanel").then((m) => m.CopilotPanel), { ssr: false });

/** Every section is a phone app, in this order (a compile-time check below keeps it complete). */
const ORDER = ["experience", "projects", "skills", "education", "certifications", "activities", "contact"] as const;

const SHEET_MS = 320;

/** The Assistant's hint bubble: as on the desktop, on every visit, shortly after unlocking. */
const NUDGE_DELAY_MS = 1500;
const NUDGE_SHOW_MS = 12000;

/** How many apps deep this history entry is (0 = the home screen). */
const depthOf = (state: unknown) =>
  typeof state === "object" && state !== null && typeof (state as { phoneDepth?: unknown }).phoneDepth === "number"
    ? (state as { phoneDepth: number }).phoneDepth
    : 0;

/**
 * The open apps, topmost last. Each open app is a history entry, so the phone's
 * back gesture closes it, and #projects-style links open the matching app.
 */
function usePhoneApps() {
  const [stack, setStack] = useState<PhoneScreen[]>([]);
  const stackRef = useRef<PhoneScreen[]>([]);
  const commit = useCallback((next: PhoneScreen[]) => {
    stackRef.current = next;
    setStack(next);
  }, []);

  const open = useCallback(
    (screen: PhoneScreen) => {
      if (screen.app === "assistant" && !CHAT_API_URL) return;
      const st = stackRef.current;
      if (st.at(-1)?.app === screen.app) return commit([...st.slice(0, -1), screen]);
      const next = [...st.filter((s) => s.app !== screen.app), screen];
      commit(next);
      history.pushState({ phoneDepth: next.length }, "", `#${screen.app}`);
    },
    [commit],
  );

  const back = useCallback(() => {
    if (depthOf(history.state) > 0) history.back();
    else commit(stackRef.current.slice(0, -1));
  }, [commit]);

  const clearFilter = useCallback(() => {
    commit(stackRef.current.map((s) => (s.app === "projects" ? { ...s, filterTag: undefined } : s)));
  }, [commit]);

  useEffect(() => {
    const onPop = () => commit(stackRef.current.slice(0, depthOf(history.state)));
    window.addEventListener("popstate", onPop);
    // A link straight to an app (#projects): open it on top of the home screen, so
    // going back lands on the home screen rather than leaving the site.
    const linked = location.hash.slice(1);
    if (isPhoneApp(linked)) {
      history.replaceState(null, "", location.pathname + location.search);
      open({ app: linked });
    }
    return () => window.removeEventListener("popstate", onPop);
  }, [commit, open]);

  // The home screen behind an open app should not scroll.
  useEffect(() => {
    if (stack.length === 0) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [stack.length]);

  return { stack, open, back, clearFilter };
}

/** A full-screen app that slides up from the bottom. Its content is always in the HTML. */
function AppSheet({
  id,
  open,
  layer,
  label,
  children,
}: {
  id: string;
  open: boolean;
  layer: number;
  label?: string;
  children: ReactNode;
}) {
  return (
    <Box
      component="section"
      id={id}
      aria-labelledby={label}
      aria-hidden={!open}
      inert={!open}
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 1100 + layer,
        display: "flex",
        flexDirection: "column",
        bgcolor: "#121212",
        color: "#fff",
        transform: open ? "none" : "translateY(100%)",
        visibility: open ? "visible" : "hidden",
        boxShadow: open ? "0 -8px 30px rgba(0,0,0,0.4)" : "none",
        transition: open
          ? `transform ${SHEET_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`
          : `transform ${SHEET_MS}ms cubic-bezier(0.4, 0, 1, 1), visibility 0s ${SHEET_MS}ms`,
      }}
    >
      {children}
    </Box>
  );
}

function SectionApp({ id, open, layer, backLabel, onBack, screen, onClearFilter }: {
  id: AppId;
  open: boolean;
  layer: number;
  backLabel: string;
  onBack: () => void;
  screen?: PhoneScreen;
  onClearFilter: () => void;
}) {
  const app = windowApps[id];
  return (
    <AppSheet id={id} open={open} layer={layer} label={`${id}-heading`}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          px: 1,
          pt: "max(8px, env(safe-area-inset-top))",
          pb: 0.5,
          bgcolor: "rgba(18,18,18,0.92)",
          backdropFilter: "blur(12px)",
          borderBottom: `1px solid ${tokens.border}`,
        }}
      >
        <ButtonBase onClick={onBack} sx={{ color: tokens.accent, gap: 0.5, px: 1, py: 1, borderRadius: 1, fontSize: 16 }}>
          <ArrowBackIosNewIcon sx={{ fontSize: 18 }} />
          {backLabel}
        </ButtonBase>
      </Box>
      <Box sx={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain", px: 2, pt: 2, pb: "calc(32px + env(safe-area-inset-bottom))" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
          <img src={asset(app.icon)} alt="" width={34} height={34} loading="lazy" />
          <Typography id={`${id}-heading`} component="h2" sx={{ fontSize: 30, fontWeight: 700, color: tokens.accent }}>
            {app.title}
          </Typography>
        </Box>
        {renderSection(id, { highlight: screen?.highlight, filterTag: screen?.filterTag, onClearFilter })}
      </Box>
    </AppSheet>
  );
}

/**
 * The phone layout (below 900px), styled after a phone: a lock screen with the role
 * picker, then a home screen whose apps open each section full screen. The
 * Assistant is a dock app, and its answers open the matching apps. Every section
 * is in the server HTML, so search engines and screen readers get all the content.
 */
export function MobileLayout() {
  const role = useRole();
  const locked = usePhoneLocked();
  const { stack, open, back, clearFilter } = usePhoneApps();
  const [assistantMounted, setAssistantMounted] = useState(false);
  const [attention, setAttention] = useState(false);
  const [nudge, setNudge] = useState(false);

  useEffect(() => {
    if (!CHAT_API_URL || locked) return;
    const show = window.setTimeout(() => setNudge(true), NUDGE_DELAY_MS);
    const hide = window.setTimeout(() => setNudge(false), NUDGE_DELAY_MS + NUDGE_SHOW_MS);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
      setNudge(false);
    };
  }, [locked]);

  useEffect(() => {
    if (!CHAT_API_URL) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from storage after mount
      setAttention(!sessionStorage.getItem(COPILOT_OPENED_KEY));
    } catch {
      setAttention(true);
    }
  }, []);

  const openScreen = useCallback(
    (screen: PhoneScreen) => {
      if (screen.app === "assistant") {
        setAssistantMounted(true);
        setNudge(false);
        setAttention(false);
        try {
          sessionStorage.setItem(COPILOT_OPENED_KEY, "1");
        } catch {
          // Storage blocked: the badge may come back on the next load.
        }
      }
      open(screen);
    },
    [open],
  );

  const run = useCallback(
    (input: unknown) => {
      const target = phoneTarget(input);
      if (!target) return false;
      if ("url" in target) window.open(target.url, "_blank", "noopener,noreferrer");
      else openScreen(target.open);
      return true;
    },
    [openScreen],
  );

  const layerOf = (app: PhoneScreen["app"]) => stack.findIndex((s) => s.app === app);
  const backLabel = (app: PhoneScreen["app"]) => {
    const below = stack[layerOf(app) - 1];
    if (!below) return "Home";
    return below.app === "assistant" ? "Assistant" : windowApps[below.app].title;
  };

  return (
    <ActionRunnerContext.Provider value={run}>
      <Box component="main">
        <PhoneHome
          onOpen={openScreen}
          onSwitchView={lockPhone}
          assistant={
            CHAT_API_URL
              ? {
                  attention,
                  nudge: nudge && stack.length === 0 ? copilotNudge[role ?? DEFAULT_ROLE] : null,
                  onDismissNudge: () => setNudge(false),
                }
              : undefined
          }
          inert={locked || stack.length > 0}
        />
        {ORDER.map((id) => {
          const layer = layerOf(id);
          return (
            <SectionApp
              key={id}
              id={id}
              open={layer >= 0}
              layer={Math.max(layer, 0)}
              backLabel={backLabel(id)}
              onBack={back}
              screen={stack[layer]}
              onClearFilter={clearFilter}
            />
          );
        })}
        {CHAT_API_URL && (
          <AppSheet id="assistant" open={layerOf("assistant") >= 0} layer={Math.max(layerOf("assistant"), 0)}>
            {assistantMounted && (
              <CopilotPanel variant="sheet" open={layerOf("assistant") >= 0} role={role ?? DEFAULT_ROLE} onClose={back} />
            )}
          </AppSheet>
        )}
      </Box>
      <PhoneLockScreen />
    </ActionRunnerContext.Provider>
  );
}

// Compile-time check that the phone shows every window app.
const _allShown: (typeof WINDOW_APP_IDS)[number] extends (typeof ORDER)[number] ? true : never = true;
void _allShown;
