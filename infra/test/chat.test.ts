import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { costMicroUsd } from "../lambda/chat/budget";
import { centralDay, centralTime, formatDigest, groupVisitors, regionOf, trafficStats, viewStats, type SiteVisit, utcDaysFor, whereLine, yesterdayInCentral, type LoggedExchange } from "../lambda/chat/digest";
import { APP_IDS, careerContent, cleanReply, systemBlocks } from "../lambda/chat/prompt";
import { CHAT_LIMITS, cleanContext, validateChat } from "../lambda/chat/validate";

const session = "0f8c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f";

describe("validateChat", () => {
  it("accepts a question and defaults to the explorer view", () => {
    const r = validateChat({ message: "  What does he do?  ", sessionId: session });
    expect(r).toEqual({ ok: true, value: { message: "What does he do?", sessionId: session, role: "explorer", history: [], context: {} } });
  });

  it("rejects empty, oversized and session-less requests", () => {
    expect(validateChat({ message: " ", sessionId: session }).ok).toBe(false);
    expect(validateChat({ message: "x".repeat(CHAT_LIMITS.message + 1), sessionId: session }).ok).toBe(false);
    expect(validateChat({ message: "hi", sessionId: "bad id!" }).ok).toBe(false);
    expect(validateChat("hi").ok).toBe(false);
  });

  it("keeps only the last turns and makes them a clean user/assistant sequence", () => {
    const history = Array.from({ length: 10 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", text: `t${i}` }));
    const r = validateChat({ message: "next", sessionId: session, role: "recruiter", history });
    expect(r.ok && r.value.history.map((t) => t.text)).toEqual(["t4", "t5", "t6", "t7", "t8", "t9"]);
    expect(r.ok && r.value.role).toBe("recruiter");
    // A leading assistant turn is dropped, and a dangling user turn is removed.
    const r2 = validateChat({ message: "q", sessionId: session, history: [{ role: "assistant", text: "a" }, { role: "user", text: "u" }] });
    expect(r2.ok && r2.value.history).toEqual([]);
  });

  it("rejects malformed history", () => {
    expect(validateChat({ message: "q", sessionId: session, history: [{ role: "system", text: "x" }] }).ok).toBe(false);
    expect(validateChat({ message: "q", sessionId: session, history: "nope" }).ok).toBe(false);
  });
});

describe("cleanReply", () => {
  it("keeps valid fields and maps a filtered projects window to the desktop action shape", () => {
    const r = cleanReply({
      answer: " Here are his AWS projects. ",
      sources: ["Projects", "Projects", "Made up"],
      actions: [{ type: "open_app", app: "projects", tag: "AWS" }, { type: "open_resume" }],
    });
    expect(r).toEqual({
      answer: "Here are his AWS projects.",
      sources: ["Projects"],
      actions: [{ type: "open_app", app: "projects", filter: { tag: "AWS" } }, { type: "open_resume" }],
    });
  });

  it("drops actions and evidence that point at things not in the content", () => {
    const r = cleanReply({
      answer: "Summary",
      sources: [],
      actions: [
        { type: "open_app", app: "terminal" },
        { type: "open_evidence", kind: "project", id: "not-a-project" },
        { type: "open_evidence", kind: "project", id: "portfolio-site" }, // exists but not listed on the site
        { type: "highlight_skill", skill: "not-a-skill" },
        { type: "run_code", code: "alert(1)" },
      ],
      card: { title: "Why Roshan", points: [{ text: "Builds things", evidence: { kind: "experience", id: "nope" } }] },
    });
    expect(r?.actions).toEqual([]);
    expect(r?.card).toEqual({ title: "Why Roshan", points: [{ text: "Builds things" }] });
  });

  it("caps actions at three and rejects replies with no answer", () => {
    const actions = Array.from({ length: 5 }, () => ({ type: "open_resume" }));
    expect(cleanReply({ answer: "ok", sources: [], actions })?.actions).toHaveLength(3);
    expect(cleanReply({ answer: "", sources: [], actions: [] })).toBeNull();
    expect(cleanReply("text")).toBeNull();
  });
});

describe("prompt", () => {
  it("lists the same windows as the site", () => {
    const apps = readFileSync(join(import.meta.dirname, "..", "..", "src", "lib", "apps.ts"), "utf8");
    const site = apps.match(/WINDOW_APP_IDS = \[([^\]]*)\]/)?.[1]?.match(/"([a-z]+)"/g)?.map((s) => s.slice(1, -1));
    expect(site).toEqual([...APP_IDS]);
  });

  it("puts the cache point after the instructions and content, with the view note after it", () => {
    const blocks = systemBlocks("recruiter");
    expect(blocks.findIndex((b) => "cachePoint" in b && b.cachePoint)).toBe(2);
    expect(JSON.stringify(blocks.slice(0, 2))).toBe(JSON.stringify(systemBlocks("explorer").slice(0, 2)));
  });

  it("gives the relocation answer only when the visitor asks about it, after the cache point", () => {
    expect(JSON.stringify(careerContent())).not.toMatch(/relocat/i);
    const text = (q: string) => JSON.stringify(systemBlocks("recruiter", q));
    for (const q of ["Is he open to relocation?", "Would he move to Seattle?", "Can he work remote?", "Is he willing to work onsite?"]) {
      expect(text(q), q).toMatch(/open to relocation/);
    }
    for (const q of ["Where is he based?", "Give me a 30-second summary", "Is he authorized to work in the US?", "Why should we hire him?"]) {
      expect(text(q), q).not.toMatch(/relocat/i);
    }
    const asked = systemBlocks("recruiter", "Is he open to relocation?");
    expect(JSON.stringify(asked.slice(0, 3))).toBe(JSON.stringify(systemBlocks("recruiter").slice(0, 3)));
  });

  it("leaves out unlisted projects, image paths and editor notes", () => {
    const text = JSON.stringify(careerContent());
    expect(text).not.toContain("portfolio-site");
    expect(text).not.toContain(".webp");
    expect(text).not.toContain("$note");
    // Big enough for Bedrock prompt caching (~4k tokens), small enough to send whole.
    expect(text.length / 4).toBeGreaterThan(4096);
    expect(text.length / 4).toBeLessThan(30_000);
  });
});

describe("costMicroUsd", () => {
  it("prices input, output and cache tokens (Claude cache rates)", () => {
    const p = { input: 1, output: 5, cacheWrite: 1.25, cacheRead: 0.1 };
    expect(costMicroUsd({ inputTokens: 1000, outputTokens: 100 }, p)).toBe(1500);
    expect(costMicroUsd({ cacheWriteInputTokens: 8000 }, p)).toBe(10_000);
    expect(costMicroUsd({ cacheReadInputTokens: 8000 }, p)).toBe(800);
    expect(costMicroUsd({}, p)).toBe(0);
  });

  it("prices Nova's cache: free writes, reads at a quarter of the input price", () => {
    // Nova 2 Lite: $0.33 in, $2.75 out per million tokens.
    const p = { input: 0.33, output: 2.75, cacheWrite: 0, cacheRead: 0.25 };
    expect(costMicroUsd({ cacheWriteInputTokens: 6542 }, p)).toBe(0);
    expect(costMicroUsd({ cacheReadInputTokens: 8000 }, p)).toBe(660);
    // A typical cached answer: ~$0.0008.
    expect(costMicroUsd({ inputTokens: 50, cacheReadInputTokens: 6542, outputTokens: 220 }, p)).toBe(1162);
  });
});

describe("digest dates in Central time", () => {
  it("picks yesterday's Texas date, around midnight and across daylight saving", () => {
    // 12:30 AM CST on Dec 16 (06:30 UTC): yesterday is Dec 15.
    expect(yesterdayInCentral(new Date("2026-12-16T06:30:00Z"))).toBe("2026-12-15");
    // 11 PM CST on Dec 15 is 05:00 UTC on Dec 16, but still Dec 15 in Texas.
    expect(yesterdayInCentral(new Date("2026-12-16T05:00:00Z"))).toBe("2026-12-14");
    // The 13:00 UTC run in summer (8 AM CDT).
    expect(yesterdayInCentral(new Date("2026-07-04T13:00:00Z"))).toBe("2026-07-03");
  });

  it("reads Central days and times from logged UTC times", () => {
    expect(centralDay("2026-12-16T04:59:00.000Z#abcd")).toBe("2026-12-15");
    expect(centralDay("2026-12-16T06:00:00.000Z#abcd")).toBe("2026-12-16");
    expect(centralTime("2026-12-15T21:42:00.000Z#abcd")).toBe("3:42 PM CST");
    expect(centralTime("2026-07-03T21:42:00.000Z#abcd")).toBe("4:42 PM CDT");
    expect(utcDaysFor("2026-12-31")).toEqual(["2026-12-31", "2027-01-01"]);
  });
});

describe("digest: where a visitor was", () => {
  it("names regions and devices, and says when the source is unknown", () => {
    expect(regionOf("America/Chicago")).toBe("US Central");
    expect(regionOf("Europe/Berlin")).toBe("Berlin");
    expect(regionOf("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
    expect(regionOf(undefined)).toBeUndefined();
    expect(whereLine({ device: "phone", timeZone: "Asia/Kolkata", from: "linkedin.com" })).toBe("📱 Phone  ·  🌎 India  ·  ↪ from linkedin.com");
    expect(whereLine({})).toBe("↪ direct visit or unknown");
  });

  it("keeps only well-formed context from the browser", () => {
    expect(cleanContext({ device: "phone", timeZone: "America/Chicago", from: "LinkedIn.com" })).toEqual({
      device: "phone",
      timeZone: "America/Chicago",
      from: "linkedin.com",
    });
    expect(cleanContext({ device: "fridge", timeZone: "<script>", from: "https://evil.example/path?x=1" })).toEqual({});
    expect(cleanContext("nope")).toEqual({});
    expect(cleanContext({ visitor: "0123456789abcdef0123" })).toEqual({ visitor: "0123456789abcdef0123" });
    expect(cleanContext({ visitor: "short" })).toEqual({});
    const v = validateChat({ message: "Hi", sessionId: "0123456789abcdef", role: "recruiter", context: { device: "desktop" } });
    expect(v.ok && v.value.context).toEqual({ device: "desktop" });
  });
});

describe("formatDigest", () => {
  const row = (session: string, at: string, question: string, extra: Partial<LoggedExchange> = {}): LoggedExchange => ({
    at: `2026-12-15T${at}:00.000Z#abcd`,
    session,
    role: "recruiter",
    question,
    answer: "An answer.",
    sources: "Experience",
    actions: "open_app",
    microUsd: 1500,
    ...extra,
  });
  const rows = [
    row("bbbb2222", "21:00", "Q3", { role: "explorer", device: "phone", timeZone: "America/Chicago", from: "linkedin.com" }),
    row("aaaa1111", "16:01", "Q2"),
    row("aaaa1111", "16:00", "Q1 <b>bold</b> & more", { device: "desktop", timeZone: "Asia/Kolkata" }),
  ];

  it("numbers visitors in the order they arrived, with Central times and totals", () => {
    const { subject, text } = formatDigest("2026-12-15", rows);
    expect(subject).toBe("Roshan's Portfolio: Tue, Dec 15 · 2 visitors (1 recruiter) · 3 questions");
    // No recruiter count when there were none; singular for one.
    expect(formatDigest("2026-12-15", [row("cccc3333", "18:00", "Q", { role: "explorer" })]).subject).toBe(
      "Roshan's Portfolio: Tue, Dec 15 · 1 visitor · 1 question",
    );
    expect(text).toContain("Assistant: 3 questions from 2 visitors (Recruiter view 2, Explorer view 1). Estimated model cost: $0.0045.");
    expect(text).toContain("VISITOR 1 · Recruiter view · 10:00 AM CST");
    expect(text).toContain("💻 Desktop  ·  🌎 India  ·  ↪ direct visit or unknown");
    expect(text).toContain("VISITOR 2 · Explorer view · 3:00 PM CST");
    expect(text).toContain("[10:01 AM CST] Q: Q2");
    expect(text).toContain("$0.0045");
    expect(text.indexOf("Q1")).toBeLessThan(text.indexOf("Q2"));
  });

  it("counts one browser across tabs and both views as one visitor", () => {
    const mixed = [
      row("tab-one-0001", "16:00", "R1", { visitor: "v1" }),
      row("tab-two-0002", "16:05", "E1", { visitor: "v1", role: "explorer" }),
      row("tab-one-0001", "16:10", "R2", { visitor: "v1" }),
      row("old-session1", "17:00", "X1", { role: "explorer" }),
    ];
    const visitors = groupVisitors(mixed);
    expect(visitors.map((v) => [v.roles, v.rows.length])).toEqual([[["recruiter", "explorer"], 3], [["explorer"], 1]]);
    expect(viewStats(visitors, "recruiter")).toEqual({ questions: 2, visitors: 1 });
    expect(viewStats(visitors, "explorer")).toEqual({ questions: 2, visitors: 2 });
    const { subject, text, html } = formatDigest("2026-12-15", mixed);
    expect(subject).toContain("2 visitors (1 recruiter) · 4 questions");
    expect(text).toContain("Picked a view: Recruiter 1, Explorer 2 (1 both).");
    expect(text).toContain("VISITOR 1 · Recruiter + Explorer views");
    expect(text).toContain("(Explorer) Q: E1");
    expect(html).toContain("switched views");
  });

  const visit = (visitor: string, extra: Partial<SiteVisit> = {}): SiteVisit => ({
    visitor,
    first: "2026-12-15T15:00:00.000Z",
    last: "2026-12-15T15:05:00.000Z",
    loads: 1,
    roles: [],
    ...extra,
  });

  it("merges site visits with the chat log, one person per browser", () => {
    const visits = [
      visit("v1", { roles: ["recruiter"], device: "desktop", timeZone: "America/Chicago", from: "linkedin.com", loads: 2 }),
      visit("v2", { roles: ["explorer"], device: "phone", timeZone: "Asia/Kolkata" }),
      visit("v3", { device: "phone", from: "linkedin.com" }),
    ];
    // v1 also asked the assistant from the explorer view; an old log row has no browser id.
    const chats = [row("tab-0001", "16:00", "E1", { visitor: "v1", role: "explorer" }), row("old-tab-01", "17:00", "R1")];
    const t = trafficStats(visits, groupVisitors(chats));
    expect(t).toMatchObject({ visitors: 4, loads: 4, recruiter: 2, explorer: 2, both: 1, noView: 1, usedAssistant: 2 });
    expect(t.sources).toEqual([["direct", 2], ["linkedin.com", 2]]);
    expect(t.devices).toEqual([["📱 Phone", 2], ["💻 Desktop", 1]]);
    expect(t.regions).toEqual([["India", 1], ["US Central", 1]]);

    const { subject, text, html } = formatDigest("2026-12-15", chats, visits);
    expect(subject).toBe("Roshan's Portfolio: Tue, Dec 15 · 4 visitors (2 recruiters) · 2 questions");
    expect(text).toContain("4 visitors opened the site 4 times.");
    expect(text).toContain("Picked a view: Recruiter 2, Explorer 2 (1 both); 1 left at the lock screen.");
    expect(text).toContain("Came from: direct 2  ·  linkedin.com 2");
    expect(html).toContain("Site traffic");
    expect(html).toContain("used the assistant");
  });

  it("still reports a day with visitors but no questions", () => {
    const { subject, text, html } = formatDigest("2026-12-15", [], [visit("v1", { roles: ["recruiter"] })]);
    expect(subject).toBe("Roshan's Portfolio: Tue, Dec 15 · 1 visitor (1 recruiter) · 0 questions");
    expect(text).toContain("Assistant: no questions.");
    expect(html).toContain("Nobody asked the assistant anything.");
  });

  it("builds an HTML email with one card per visitor, escaping visitor text", () => {
    const { html } = formatDigest("2026-12-15", rows);
    expect(html.match(/>Visitor \d/g)).toEqual([">Visitor 1", ">Visitor 2"]);
    expect(html).toContain("Q1 &lt;b&gt;bold&lt;/b&gt; &amp; more");
    expect(html).not.toContain("<b>bold</b>");
    expect(html).toContain("10:00 AM – 10:01 AM CST");
    expect(html).toContain("↪ from linkedin.com");
    expect(html).toContain("(Central time)");
  });
});

describe("linkName", () => {
  it("names offered links in words for the digest", async () => {
    const { linkName } = await import("../lambda/chat/index");
    expect(linkName({ type: "open_app", app: "experience" })).toBe("Experience");
    expect(linkName({ type: "open_app", app: "projects", filter: { tag: "Python" } })).toBe("Projects: Python");
    expect(linkName({ type: "highlight_skill", skill: "Kubernetes" })).toBe("Skills: Kubernetes");
    expect(linkName({ type: "open_resume" })).toBe("Résumé");
    expect(linkName({ type: "open_evidence", kind: "project", id: "deppy" })).toBe("Project: deppy");
  });
});

describe("handler while switched off", () => {
  it("answers with the offline notice before counting, logging or calling Bedrock", async () => {
    delete process.env.CHAT_ENABLED;
    const { handler, OFFLINE_MESSAGE } = await import("../lambda/chat/index");
    const res = (await handler({ body: "not even json" } as never)) as { statusCode: number; body: string };
    expect(res.statusCode).toBe(503);
    expect(JSON.parse(res.body)).toEqual({ error: OFFLINE_MESSAGE, code: "offline" });
  });
});
