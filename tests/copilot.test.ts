import { describe, expect, it } from "vitest";
import { buildHistory, chatUrlFrom, COPILOT_LIMITS, type CopilotMessage } from "@/lib/copilot";
import { copilotIntro, copilotNudge, ROLES } from "@/lib/roles";

const reply = (answer: string): CopilotMessage => ({ from: "copilot", reply: { answer, sources: [], actions: [] } });
const asked = (text: string): CopilotMessage => ({ from: "visitor", text });

describe("chatUrlFrom", () => {
  it("puts /chat next to /contact on the same API", () => {
    expect(chatUrlFrom("https://abc.execute-api.us-east-1.amazonaws.com/contact")).toBe("https://abc.execute-api.us-east-1.amazonaws.com/chat");
    expect(chatUrlFrom("https://abc.example.com/contact/")).toBe("https://abc.example.com/chat");
  });

  it("is empty when there is no contact API to build on", () => {
    expect(chatUrlFrom("")).toBe("");
    expect(chatUrlFrom("https://example.com/other")).toBe("");
  });
});

describe("buildHistory", () => {
  it("alternates from the visitor and leaves out notices", () => {
    const h = buildHistory([asked("a"), reply("A"), { from: "notice", text: "oops" }, asked("b"), reply("B")]);
    expect(h).toEqual([
      { role: "user", text: "a" },
      { role: "assistant", text: "A" },
      { role: "user", text: "b" },
      { role: "assistant", text: "B" },
    ]);
  });

  it("drops a question whose answer failed", () => {
    const h = buildHistory([asked("lost"), { from: "notice", text: "error" }, asked("again"), reply("ok")]);
    expect(h).toEqual([
      { role: "user", text: "again" },
      { role: "assistant", text: "ok" },
    ]);
  });

  it("keeps only the last turns and starts with the visitor", () => {
    const many = Array.from({ length: 10 }, (_, i) => [asked(`q${i}`), reply(`a${i}`)]).flat();
    const h = buildHistory(many);
    expect(h.length).toBeLessThanOrEqual(COPILOT_LIMITS.historyTurns);
    expect(h[0]?.role).toBe("user");
    expect(h.at(-1)).toEqual({ role: "assistant", text: "a9" });
  });

  it("is empty before the first answer", () => {
    expect(buildHistory([])).toEqual([]);
    expect(buildHistory([asked("pending")])).toEqual([]);
  });
});

describe("copilot intro", () => {
  it("has a greeting and a few short prompts for every role", () => {
    for (const role of ROLES) {
      expect(copilotIntro[role].greeting.length).toBeGreaterThan(0);
      expect(copilotIntro[role].prompts.length).toBeGreaterThanOrEqual(3);
      for (const p of copilotIntro[role].prompts) expect(p.length).toBeLessThanOrEqual(COPILOT_LIMITS.message);
      // The hint sits in one line above the taskbar.
      expect(copilotNudge[role]).toMatch(/Roshan's Assistant/);
      expect(copilotNudge[role].length).toBeLessThanOrEqual(45);
    }
  });
});
