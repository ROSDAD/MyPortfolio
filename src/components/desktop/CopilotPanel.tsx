"use client";
import ArrowBackIosNewIcon from "@mui/icons-material/ArrowBackIosNew";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import { Box, Button, Chip, IconButton, InputBase, Stack, Typography } from "@mui/material";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { asset } from "@/lib/asset";
import { actionLabel, evidenceLabel, parseDesktopAction, type DesktopAction } from "@/lib/desktop-actions";
import { PHONE_ASSISTANT_ICON } from "@/lib/phone";
import { askCopilot, COPILOT_LIMITS, CopilotError, visitContext, type CopilotMessage, type CopilotReply } from "@/lib/copilot";
import { copilotIntro, type Role } from "@/lib/roles";
import { tokens } from "@/theme/theme";
import { useActionRunner } from "@/components/ActionRunner";

const PANEL_WIDTH = 400;

/**
 * The reply's actions as links: valid ones only, one per label, and none that
 * repeats an evidence link already in the card.
 */
function answerLinks(reply: CopilotReply): { action: DesktopAction; label: string }[] {
  const seen = new Set((reply.card?.points ?? []).flatMap((p) => (p.evidence ? [evidenceLabel(p.evidence.kind, p.evidence.id)] : [])));
  const links: { action: DesktopAction; label: string }[] = [];
  for (const raw of reply.actions) {
    const action = parseDesktopAction(raw);
    if (!action) continue;
    const label = actionLabel(action);
    if (seen.has(label)) continue;
    seen.add(label);
    links.push({ action, label });
  }
  return links;
}

function Bubble({ from, children }: { from: "visitor" | "copilot" | "notice"; children: ReactNode }) {
  const visitor = from === "visitor";
  return (
    <Box
      sx={{
        alignSelf: visitor ? "flex-end" : "stretch",
        maxWidth: visitor ? "85%" : "100%",
        px: 1.75,
        py: 1.25,
        borderRadius: 2,
        bgcolor: visitor ? tokens.windowsBlue : from === "notice" ? "rgba(255,186,0,0.12)" : "rgba(255,255,255,0.06)",
        border: from === "notice" ? "1px solid rgba(255,186,0,0.4)" : "none",
        color: "#fff",
        fontSize: 14,
        lineHeight: 1.5,
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
      }}
    >
      {children}
    </Box>
  );
}

function Answer({ reply, run, sheet }: { reply: CopilotReply; run: (action: unknown) => boolean; sheet: boolean }) {
  const links = answerLinks(reply);
  return (
    <Bubble from="copilot">
      <Typography component="p" sx={{ fontSize: 14, m: 0 }}>
        {reply.answer}
      </Typography>
      {reply.card && (
        <Box sx={{ mt: 1.25, p: 1.5, borderRadius: 1.5, bgcolor: "rgba(0,0,0,0.25)", border: `1px solid ${tokens.border}` }}>
          <Typography component="p" sx={{ fontSize: 14, fontWeight: 600, mb: 0.75 }}>
            {reply.card.title}
          </Typography>
          <Stack component="ul" sx={{ m: 0, pl: 2.25, gap: 0.75 }}>
            {reply.card.points.map((p, i) => (
              <li key={i}>
                <Typography component="span" sx={{ fontSize: 13.5 }}>
                  {p.text}
                </Typography>
                {p.evidence && (
                  <Button
                    size="small"
                    onClick={() => run({ type: "open_evidence", ...p.evidence })}
                    sx={{ ml: 0.5, py: 0, minWidth: 0, fontSize: 12.5, color: tokens.accent, verticalAlign: "baseline" }}
                  >
                    {evidenceLabel(p.evidence.kind, p.evidence.id)} ↗
                  </Button>
                )}
              </li>
            ))}
          </Stack>
        </Box>
      )}
      {links.length > 0 && (
        // Nothing opens on its own: each window waits for the visitor's click.
        <Stack direction="row" sx={{ mt: 1.25, flexWrap: "wrap", gap: 0.75 }} aria-label={sheet ? "Open an app" : "Open a window"}>
          {links.map(({ action, label }) => (
            <Button
              key={label}
              size="small"
              variant="outlined"
              onClick={() => run(action)}
              sx={{ py: 0.25, minWidth: 0, fontSize: 12.5, textTransform: "none", color: tokens.accent, borderColor: "rgba(255,255,255,0.25)" }}
            >
              {label} ↗
            </Button>
          ))}
        </Stack>
      )}
      {reply.sources.length > 0 && (
        <Typography component="p" sx={{ mt: 1, fontSize: 12, color: "rgba(255,255,255,0.6)" }}>
          From: {reply.sources.join(", ")}
        </Typography>
      )}
    </Bubble>
  );
}

/**
 * "docked": the desktop panel above the taskbar. "sheet": fills its parent, for the
 * phone's full-screen Assistant app (the sheet around it does the sliding).
 */
export function CopilotPanel({
  open,
  role,
  onClose,
  variant = "docked",
}: {
  open: boolean;
  role: Role;
  onClose: () => void;
  variant?: "docked" | "sheet";
}) {
  const runner = useActionRunner();
  const run = runner ?? (() => false);
  const sheet = variant === "sheet";
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  /** Set when asking again won't help: a daily limit, the monthly cap, or Copilot switched off. */
  const [closedCode, setClosedCode] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | undefined>();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);
  const intro = copilotIntro[role];
  // Once the conversation has started: up to three questions not asked yet, above the input.
  const asked = new Set(messages.flatMap((m) => (m.from === "visitor" ? [m.text] : [])));
  const quick =
    messages.length > 0 && !busy && !closedCode
      ? [...new Set([...intro.prompts, ...intro.more])].filter((p) => !asked.has(p)).slice(0, 3)
      : [];

  useEffect(() => {
    // On a phone, focusing would pop the keyboard over the suggested questions.
    if (open && !sheet) inputRef.current?.focus();
  }, [open, sheet]);

  useEffect(() => () => pending.current?.abort(), []);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, busy]);

  async function ask(text: string) {
    const message = text.trim().slice(0, COPILOT_LIMITS.message);
    if (!message || busy || closedCode) return;
    const history = messages;
    setMessages((m) => [...m, { from: "visitor", text: message }]);
    setDraft("");
    setBusy(true);
    const controller = new AbortController();
    pending.current = controller;
    try {
      const reply = await askCopilot(message, role, history, controller.signal, visitContext(sheet));
      setMessages((m) => [...m, { from: "copilot", reply }]);
      setRemaining(reply.remaining);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      const err = e instanceof CopilotError ? e : new CopilotError("Something went wrong. Please try again.", 0);
      setMessages((m) => [...m, { from: "notice", text: err.message }]);
      if (err.code) setClosedCode(err.code);
    } finally {
      setBusy(false);
      pending.current = null;
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(draft);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void ask(draft);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  return (
    <Box
      role="dialog"
      aria-label="Roshan's Assistant"
      aria-hidden={!open}
      inert={!open}
      sx={
        sheet
          ? { height: "100%", display: "flex", flexDirection: "column", color: "#fff", bgcolor: "#1c1c1e" }
          : {
              position: "fixed",
              right: 12,
              bottom: tokens.taskbarHeight + 12,
              width: PANEL_WIDTH,
              maxWidth: "calc(100vw - 24px)",
              height: "min(640px, calc(100vh - 96px))",
              zIndex: 1100,
              display: "flex",
              flexDirection: "column",
              bgcolor: "rgba(32,32,32,0.92)",
              backdropFilter: "blur(16px)",
              border: `1px solid ${tokens.border}`,
              borderRadius: 2,
              boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
              color: "#fff",
              transformOrigin: "bottom right",
              transition: "opacity 160ms ease, transform 160ms ease",
              opacity: open ? 1 : 0,
              transform: open ? "none" : "translateY(16px) scale(0.98)",
              pointerEvents: open ? "auto" : "none",
              "@media (prefers-reduced-motion: reduce)": { transition: "none" },
            }
      }
    >
      <Stack
        direction="row"
        sx={{ alignItems: "center", gap: 1.25, px: 2, py: 1.25, pt: sheet ? "max(12px, env(safe-area-inset-top))" : 1.25, borderBottom: `1px solid ${tokens.border}` }}
      >
        {sheet && (
          <IconButton aria-label="Back to the home screen" onClick={onClose} size="small" sx={{ color: tokens.accent, ml: -1 }}>
            <ArrowBackIosNewIcon fontSize="small" />
          </IconButton>
        )}
        <img src={asset(sheet ? PHONE_ASSISTANT_ICON : "/icons/system/microsoft-copilot.svg")} alt="" width={28} height={28} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, lineHeight: 1.2 }}>
            Roshan&apos;s Assistant
          </Typography>
          <Typography sx={{ fontSize: 12, color: "rgba(255,255,255,0.6)" }}>Answers from Roshan&apos;s portfolio</Typography>
        </Box>
        {!sheet && (
          <IconButton aria-label="Close Roshan's Assistant" onClick={onClose} size="small" sx={{ color: "#fff" }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </Stack>

      <Stack ref={listRef} aria-live="polite" sx={{ flex: 1, overflowY: "auto", p: 2, gap: 1.25 }}>
        <Bubble from="copilot">{sheet ? intro.phoneGreeting : intro.greeting}</Bubble>
        {messages.length === 0 && (
          <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }} aria-label="Suggested questions">
            {intro.prompts.map((p) => (
              <Chip
                key={p}
                label={p}
                onClick={() => void ask(p)}
                variant="outlined"
                sx={{ color: "#fff", borderColor: "rgba(255,255,255,0.3)", height: "auto", py: 0.5, "& .MuiChip-label": { whiteSpace: "normal" } }}
              />
            ))}
          </Stack>
        )}
        {messages.map((m, i) =>
          m.from === "copilot" ? (
            <Answer key={i} reply={m.reply} run={run} sheet={sheet} />
          ) : (
            <Bubble key={i} from={m.from}>
              {m.text}
            </Bubble>
          ),
        )}
        {busy && (
          <Typography sx={{ fontSize: 13, color: "rgba(255,255,255,0.6)" }} role="status">
            Thinking…
          </Typography>
        )}
      </Stack>

      <Box component="form" onSubmit={submit} sx={{ px: 1.5, pt: 1, pb: sheet ? "max(10px, env(safe-area-inset-bottom))" : 1.25, borderTop: `1px solid ${tokens.border}` }}>
        {quick.length > 0 && (
          <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mb: 1 }} aria-label="Quick questions">
            {quick.map((p) => (
              <Chip
                key={p}
                label={p}
                size="small"
                onClick={() => void ask(p)}
                variant="outlined"
                sx={{ color: "rgba(255,255,255,0.9)", borderColor: "rgba(255,255,255,0.25)", fontSize: 12.5, height: "auto", py: 0.25, "& .MuiChip-label": { whiteSpace: "normal" } }}
              />
            ))}
          </Stack>
        )}
        <Stack direction="row" sx={{ alignItems: "flex-end", gap: 1, bgcolor: "rgba(255,255,255,0.06)", borderRadius: 1.5, pl: 1.5, pr: 0.5, py: 0.5 }}>
          <InputBase
            inputRef={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={closedCode === "offline" ? "The assistant isn't switched on yet" : closedCode ? "No more questions for now" : "Ask about Roshan…"}
            disabled={Boolean(closedCode)}
            multiline
            maxRows={4}
            slotProps={{ input: { maxLength: COPILOT_LIMITS.message, "aria-label": "Your question" } }}
            sx={{ flex: 1, color: "#fff", fontSize: 14, py: 0.75 }}
          />
          <IconButton type="submit" aria-label="Send" disabled={busy || !draft.trim() || Boolean(closedCode)} sx={{ color: tokens.accent }}>
            <SendIcon fontSize="small" />
          </IconButton>
        </Stack>
        <Typography sx={{ mt: 0.75, fontSize: 11, color: "rgba(255,255,255,0.55)", lineHeight: 1.4 }}>
          AI answers can be wrong; the {sheet ? "apps" : "windows"} have the details. Questions and an anonymous visit count are kept for 90 days, with a random browser ID, the device type, time zone and referring site, but no names or IP addresses.
          {remaining !== undefined && remaining <= 5 && ` ${remaining} question${remaining === 1 ? "" : "s"} left today.`}
        </Typography>
      </Box>
    </Box>
  );
}
