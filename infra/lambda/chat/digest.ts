// Daily digest: emails yesterday's site traffic and assistant conversations to Roshan, as an HTML
// email (plain text as the fallback). "Yesterday" is the calendar day in Texas
// (America/Chicago), and every time is shown in Central time. Runs once a day from
// an EventBridge schedule; sends nothing on quiet days.
import { DynamoDBClient, QueryCommand, type AttributeValue } from "@aws-sdk/client-dynamodb";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { CENTRAL_TIME_ZONE, centralDayOf } from "../shared/central";

const env = {
  logTable: process.env.LOG_TABLE_NAME!,
  visitTable: process.env.VISIT_TABLE_NAME,
  to: process.env.DIGEST_TO!,
  from: process.env.DIGEST_FROM!,
};

export const DIGEST_TIME_ZONE = CENTRAL_TIME_ZONE;

export interface LoggedExchange {
  /** ISO time in UTC, then "#" and a random suffix. */
  at: string;
  session: string;
  role: string;
  question: string;
  answer: string;
  card?: string;
  sources: string;
  actions: string;
  microUsd: number;
  device?: string;
  timeZone?: string;
  from?: string;
  /** Hashed anonymous browser id: the same person across tabs, views and visits. */
  visitor?: string;
}

// ---- Dates and times in Central time ----------------------------------------

const timeFormat = new Intl.DateTimeFormat("en-US", { timeZone: DIGEST_TIME_ZONE, hour: "numeric", minute: "2-digit", timeZoneName: "short" });
const longDayFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" });
const shortDayFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });

const instant = (at: string) => new Date(at.split("#")[0]!);

/** The Central-time calendar day (YYYY-MM-DD) of a logged time. */
export const centralDay = (at: string | Date) => centralDayOf(typeof at === "string" ? instant(at) : at);

/** "3:42 PM CST". */
export const centralTime = (at: string) => timeFormat.format(instant(at)).replace(/ /g, " ");

/** Yesterday's date in Texas, at the moment `now`. */
export function yesterdayInCentral(now = new Date()): string {
  const today = new Date(`${centralDay(now)}T00:00:00Z`);
  return new Date(today.getTime() - 86400_000).toISOString().slice(0, 10);
}

/** The UTC days whose log partitions can hold a Central-time day: that day and the next. */
export function utcDaysFor(day: string): string[] {
  const next = new Date(new Date(`${day}T00:00:00Z`).getTime() + 86400_000).toISOString().slice(0, 10);
  return [day, next];
}

// ---- Where a visitor was ------------------------------------------------------

const REGIONS: Record<string, string> = {
  "America/Chicago": "US Central",
  "America/New_York": "US Eastern",
  "America/Detroit": "US Eastern",
  "America/Denver": "US Mountain",
  "America/Phoenix": "Arizona",
  "America/Los_Angeles": "US Pacific",
  "America/Anchorage": "Alaska",
  "Pacific/Honolulu": "Hawaii",
  "America/Toronto": "Canada Eastern",
  "America/Vancouver": "Canada Pacific",
  "Asia/Kolkata": "India",
  "Asia/Calcutta": "India",
  "Europe/London": "UK",
  "Asia/Dubai": "UAE",
  "Asia/Singapore": "Singapore",
};

/** A readable region for a browser time zone: "US Central", or the city ("Berlin"). */
export function regionOf(timeZone?: string): string | undefined {
  if (!timeZone) return undefined;
  return REGIONS[timeZone] ?? timeZone.split("/").pop()!.replace(/_/g, " ");
}

const DEVICE_LABEL: Record<string, string> = { desktop: "💻 Desktop", tablet: "📲 Tablet", phone: "📱 Phone" };

/** One line about where a session came from, e.g. "📱 Phone · 🌎 US Central · ↪ linkedin.com". */
export function whereLine(r: Pick<LoggedExchange, "device" | "timeZone" | "from">): string {
  const region = regionOf(r.timeZone);
  return [
    r.device ? DEVICE_LABEL[r.device] ?? r.device : undefined,
    region ? `🌎 ${region}` : undefined,
    r.from ? `↪ from ${r.from}` : "↪ direct visit or unknown",
  ]
    .filter(Boolean)
    .join("  ·  ");
}

// ---- Formatting -----------------------------------------------------------------

export interface Visitor {
  id: string;
  /** The views they asked from, in the order they first used them. */
  roles: string[];
  rows: LoggedExchange[];
}

/**
 * Unique visitors in the order they arrived, each with their questions in time order.
 * One person is one browser id, across tabs and both views; older logs without one
 * fall back to the tab's session.
 */
export function groupVisitors(rows: LoggedExchange[]): Visitor[] {
  const map = new Map<string, Visitor>();
  for (const r of [...rows].sort((a, b) => a.at.localeCompare(b.at))) {
    const key = r.visitor ? `v:${r.visitor}` : `s:${r.session}`;
    const v = map.get(key) ?? { id: r.visitor ?? r.session, roles: [], rows: [] };
    if (!v.roles.includes(r.role)) v.roles.push(r.role);
    v.rows.push(r);
    map.set(key, v);
  }
  return [...map.values()];
}

/** Questions and unique visitors for one view. A visitor who used both views counts in each. */
export function viewStats(visitors: Visitor[], role: string): { questions: number; visitors: number } {
  return {
    questions: visitors.reduce((n, v) => n + v.rows.filter((r) => r.role === role).length, 0),
    visitors: visitors.filter((v) => v.roles.includes(role)).length,
  };
}

/** One browser's day on the site, from the visit table (lambda/visit). */
export interface SiteVisit {
  /** Hashed browser id, matching LoggedExchange.visitor. */
  visitor: string;
  first: string;
  last: string;
  /** Times the site was opened. */
  loads: number;
  /** Views picked on the lock screen. */
  roles: string[];
  device?: string;
  timeZone?: string;
  from?: string;
}

export interface Traffic {
  /** Unique people: site visitors, plus anyone in the chat log the visit table missed. */
  visitors: number;
  loads: number;
  recruiter: number;
  explorer: number;
  both: number;
  /** Opened the site but never picked a view. */
  noView: number;
  usedAssistant: number;
  /** Most common first, as [name, visitors]. */
  sources: [string, number][];
  devices: [string, number][];
  regions: [string, number][];
}

const tally = (values: string[]): [string, number][] => {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

/** Who came to the site, merged with who asked the assistant, one person per browser id. */
export function trafficStats(visits: SiteVisit[], chatVisitors: Visitor[]): Traffic {
  type Person = { roles: Set<string>; device?: string; timeZone?: string; from?: string };
  const people = new Map<string, Person>();
  for (const v of visits) people.set(`v:${v.visitor}`, { roles: new Set(v.roles), device: v.device, timeZone: v.timeZone, from: v.from });
  for (const c of chatVisitors) {
    const first = c.rows[0]!;
    const key = first.visitor ? `v:${first.visitor}` : `s:${first.session}`;
    const p = people.get(key) ?? { roles: new Set<string>(), device: first.device, timeZone: first.timeZone, from: first.from };
    c.roles.forEach((r) => p.roles.add(r));
    people.set(key, p);
  }
  const all = [...people.values()];
  return {
    visitors: all.length,
    loads: visits.reduce((n, v) => n + v.loads, 0),
    recruiter: all.filter((p) => p.roles.has("recruiter")).length,
    explorer: all.filter((p) => p.roles.has("explorer")).length,
    both: all.filter((p) => p.roles.size > 1).length,
    noView: all.filter((p) => p.roles.size === 0).length,
    usedAssistant: chatVisitors.length,
    sources: tally(all.map((p) => p.from ?? "direct")),
    devices: tally(all.flatMap((p) => (p.device ? [DEVICE_LABEL[p.device] ?? p.device] : []))),
    regions: tally(
      all.flatMap((p) => {
        const r = regionOf(p.timeZone);
        return r ? [r] : [];
      }),
    ),
  };
}

/** "linkedin.com 6 · direct 5 · github.com 3", top five. */
const topList = (items: [string, number][]) =>
  items
    .slice(0, 5)
    .map(([name, n]) => `${name} ${n}`)
    .join("  ·  ");


function parseCard(card?: string): { title: string; points: string[] } | undefined {
  if (!card) return undefined;
  try {
    const c = JSON.parse(card) as { title: string; points: { text: string }[] };
    return { title: c.title, points: c.points.map((p) => p.text) };
  } catch {
    return undefined; // A malformed card is skipped, not fatal.
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const ROLE_STYLE: Record<string, { label: string; color: string; tint: string }> = {
  recruiter: { label: "Recruiter", color: "#0b63c5", tint: "#e8f1fc" },
  explorer: { label: "Explorer", color: "#15803d", tint: "#e9f7ee" },
};
const roleStyle = (role: string) => ROLE_STYLE[role] ?? { label: role, color: "#555", tint: "#f2f2f2" };

export function formatDigest(day: string, rows: LoggedExchange[], visits: SiteVisit[] = []): { subject: string; text: string; html: string } {
  const visitors = groupVisitors(rows);
  const traffic = trafficStats(visits, visitors);
  const usd = rows.reduce((sum, r) => sum + r.microUsd, 0) / 1_000_000;
  const dateLabel = longDayFormat.format(new Date(`${day}T12:00:00Z`));
  const rec = viewStats(visitors, "recruiter");
  const exp = viewStats(visitors, "explorer");
  // Site traffic, in words. Lines with nothing to say are left out.
  const trafficLines = [
    `${plural(traffic.visitors, "visitor")}${traffic.loads ? ` opened the site ${plural(traffic.loads, "time")}` : ""}.`,
    `Picked a view: Recruiter ${traffic.recruiter}, Explorer ${traffic.explorer}${traffic.both ? ` (${traffic.both} both)` : ""}${traffic.noView ? `; ${traffic.noView} left at the lock screen` : ""}.`,
    traffic.sources.length ? `Came from: ${topList(traffic.sources)}` : "",
    traffic.devices.length ? `Devices: ${topList(traffic.devices)}` : "",
    traffic.regions.length ? `Regions: ${topList(traffic.regions)}` : "",
  ].filter(Boolean);
  const assistantLine = rows.length
    ? `Assistant: ${plural(rows.length, "question")} from ${plural(visitors.length, "visitor")} (Recruiter view ${rec.questions}, Explorer view ${exp.questions}). Estimated model cost: $${usd.toFixed(4)}.`
    : "Assistant: no questions.";
  // Which day, first, so it reads at a glance in an inbox list.
  const subject = `Roshan's Portfolio: ${shortDayFormat.format(new Date(`${day}T12:00:00Z`))} · ${plural(traffic.visitors, "visitor")}${traffic.recruiter ? ` (${traffic.recruiter} recruiter${traffic.recruiter === 1 ? "" : "s"})` : ""} · ${plural(rows.length, "question")}`;

  const viewsLabel = (v: Visitor) => `${v.roles.map((r) => roleStyle(r).label).join(" + ")} view${v.roles.length > 1 ? "s" : ""}`;

  // Plain text, for mail apps that don't show HTML.
  const text: string[] = [`Roshan's Portfolio: ${dateLabel} (Central time)`, "", "SITE TRAFFIC", ...trafficLines, "", assistantLine, ""];
  visitors.forEach((v, i) => {
    const first = v.rows[0]!;
    const mixed = v.roles.length > 1;
    text.push("━".repeat(48));
    text.push(`VISITOR ${i + 1} · ${viewsLabel(v)} · ${centralTime(first.at)}`);
    text.push(whereLine(first));
    text.push("━".repeat(48));
    for (const r of v.rows) {
      text.push(`[${centralTime(r.at)}]${mixed ? ` (${roleStyle(r.role).label})` : ""} Q: ${r.question}`);
      text.push(`A: ${r.answer}`);
      const card = parseCard(r.card);
      if (card) {
        text.push(`   Card: ${card.title}`);
        for (const p of card.points) text.push(`   - ${p}`);
      }
      const extras = [r.sources && `sources: ${r.sources}`, r.actions && `links: ${r.actions}`].filter(Boolean);
      if (extras.length) text.push(`   (${extras.join("; ")})`);
      text.push("");
    }
  });
  text.push("Logs are deleted automatically after 90 days.");

  // HTML: tables and inline styles, which every mail app renders.
  const stat = (value: string | number, label: string) =>
    `<td style="padding:0 22px 0 0;vertical-align:top;"><div style="font-size:24px;font-weight:700;color:#fff;">${esc(String(value))}</div><div style="font-size:12px;color:#c7d2e0;">${esc(label)}</div></td>`;
  const viewTile = (role: string, s: { questions: number; visitors: number }) => {
    const st = roleStyle(role);
    return `<td width="50%" style="padding:0 6px;vertical-align:top;">
      <div style="padding:10px 12px;border-radius:8px;background:rgba(255,255,255,0.08);border-top:3px solid ${st.color};">
        <div style="font-size:12px;font-weight:600;color:#fff;">${esc(st.label)} view</div>
        <div style="font-size:13px;color:#c7d2e0;margin-top:2px;"><b style="color:#fff;">${s.visitors}</b> ${s.visitors === 1 ? "visitor" : "visitors"} · <b style="color:#fff;">${s.questions}</b> ${s.questions === 1 ? "question" : "questions"}</div>
      </div></td>`;
  };
  const badge = (role: string) => {
    const st = roleStyle(role);
    return `<span style="display:inline-block;margin-left:6px;padding:2px 9px;border-radius:999px;background:${st.color};color:#fff;font-size:11px;font-weight:600;vertical-align:middle;">${esc(st.label)}</span>`;
  };

  const visitorHtml = visitors
    .map((v, i) => {
      const st = roleStyle(v.roles[0]!);
      const mixed = v.roles.length > 1;
      const first = v.rows[0]!;
      const last = v.rows[v.rows.length - 1]!;
      const span = v.rows.length > 1 ? `${centralTime(first.at).replace(/ C[SD]T$/, "")} – ${centralTime(last.at)}` : centralTime(first.at);
      const exchanges = v.rows
        .map((r) => {
          const rs = roleStyle(r.role);
          const card = parseCard(r.card);
          const cardHtml = card
            ? `<div style="margin-top:8px;padding:10px 12px;border:1px solid #e3e6ea;border-radius:8px;background:#fff;"><div style="font-weight:600;font-size:13px;margin-bottom:4px;">${esc(card.title)}</div><ul style="margin:0;padding-left:18px;font-size:13px;color:#333;">${card.points.map((p) => `<li style="margin:2px 0;">${esc(p)}</li>`).join("")}</ul></div>`
            : "";
          const meta = [r.sources && `Sources: ${r.sources}`, r.actions && `Links: ${r.actions}`].filter(Boolean).join("  ·  ");
          const viewTag = mixed ? ` · <span style="color:${rs.color};font-weight:600;">${esc(rs.label)} view</span>` : "";
          return `
          <tr><td style="padding:10px 0 0;">
            <div style="font-size:11px;color:#888;margin-bottom:3px;">${esc(centralTime(r.at))}${viewTag}</div>
            <div style="display:inline-block;max-width:92%;padding:8px 12px;border-radius:12px 12px 12px 2px;background:${rs.tint};color:#111;font-size:14px;font-weight:600;">${esc(r.question)}</div>
          </td></tr>
          <tr><td style="padding:6px 0 0 18px;">
            <div style="padding:9px 12px;border-radius:12px 12px 2px 12px;background:#f4f5f7;color:#222;font-size:14px;line-height:1.5;">${esc(r.answer)}${cardHtml}</div>
            ${meta ? `<div style="font-size:11px;color:#999;margin-top:4px;">${esc(meta)}</div>` : ""}
          </td></tr>`;
        })
        .join("");
      return `
      <tr><td style="padding:0 0 18px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;background:#fff;border:1px solid #e3e6ea;border-left:5px solid ${mixed ? "#7c3aed" : st.color};border-radius:10px;">
          <tr><td style="padding:14px 16px 4px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
              <td style="font-size:16px;font-weight:700;color:#111;">Visitor ${i + 1}${v.roles.map(badge).join("")}</td>
              <td align="right" style="font-size:12px;color:#666;white-space:nowrap;">${esc(span)} · ${esc(plural(v.rows.length, "question"))}</td>
            </tr></table>
            <div style="font-size:12px;color:#555;margin-top:6px;">${esc(whereLine(first))}${mixed ? `  ·  <span style="color:#7c3aed;">switched views</span>` : ""}</div>
          </td></tr>
          <tr><td style="padding:0 16px 14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${exchanges}</table></td></tr>
        </table>
      </td></tr>`;
    })
    .join("");

  const html = `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#eef1f5;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f5;"><tr><td align="center" style="padding:24px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;">
      <tr><td style="padding:22px 24px;border-radius:12px 12px 0 0;background:#1b2433;">
        <div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#8fa3bf;">Roshan's Portfolio · Daily digest</div>
        <div style="font-size:20px;font-weight:700;color:#fff;margin:4px 0 14px;">${esc(dateLabel)} <span style="font-size:13px;font-weight:400;color:#8fa3bf;">(Central time)</span></div>
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          ${stat(traffic.visitors, traffic.visitors === 1 ? "visitor" : "visitors")}${stat(traffic.usedAssistant, "used the assistant")}${stat(rows.length, rows.length === 1 ? "question" : "questions")}${stat(`$${usd.toFixed(4)}`, "model cost")}
        </tr></table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px -6px 0;"><tr>
          ${viewTile("recruiter", { visitors: traffic.recruiter, questions: rec.questions })}${viewTile("explorer", { visitors: traffic.explorer, questions: exp.questions })}
        </tr></table>
      </td></tr>
      <tr><td style="padding:18px 16px 4px;background:#eef1f5;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="padding:0 0 18px;">
            <div style="background:#fff;border:1px solid #e3e6ea;border-radius:10px;padding:14px 16px;">
              <div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#6b7686;margin-bottom:8px;">Site traffic</div>
              ${trafficLines.map((l) => `<div style="font-size:14px;color:#222;line-height:1.6;">${esc(l)}</div>`).join("")}
            </div>
          </td></tr>
          ${rows.length ? "" : `<tr><td style="padding:0 0 18px;font-size:14px;color:#6b7686;text-align:center;">Nobody asked the assistant anything.</td></tr>`}
          ${visitorHtml}
        </table>
      </td></tr>
      <tr><td style="padding:4px 16px 20px;font-size:11px;color:#8a94a3;text-align:center;">
        A visitor is one browser (an anonymous random ID), across tabs and both views; crawlers and automated browsers are not counted. Where: the device, browser time zone (a rough region) and referring site, as sent by the browser. No names or IP addresses are kept. Logs are deleted after 90 days.
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;

  return { subject, text: text.join("\n"), html };
}

// ---- Sending ----------------------------------------------------------------------

const ddb = new DynamoDBClient({});
const ses = new SESv2Client({});

const s = (item: Record<string, AttributeValue>, k: string) => item[k]?.S ?? "";

/** Site visits for a Central day; the visit table is partitioned by that day already. */
async function visitsFor(day: string): Promise<SiteVisit[]> {
  if (!env.visitTable) return [];
  const visits: SiteVisit[] = [];
  let start: Record<string, AttributeValue> | undefined;
  do {
    const r = await ddb.send(
      new QueryCommand({
        TableName: env.visitTable,
        KeyConditionExpression: "#d = :d",
        ExpressionAttributeNames: { "#d": "day" },
        ExpressionAttributeValues: { ":d": { S: day } },
        ExclusiveStartKey: start,
      }),
    );
    for (const i of r.Items ?? []) {
      visits.push({
        visitor: s(i, "visitor"),
        first: s(i, "first"),
        last: s(i, "last"),
        loads: Number(i.loads?.N ?? 0),
        roles: i.roles?.SS ?? [],
        device: i.device?.S,
        timeZone: i.timeZone?.S,
        from: i.from?.S,
      });
    }
    start = r.LastEvaluatedKey;
  } while (start);
  return visits;
}

async function rowsForUtcDay(utcDay: string): Promise<LoggedExchange[]> {
  const rows: LoggedExchange[] = [];
  let start: Record<string, AttributeValue> | undefined;
  do {
    const r = await ddb.send(
      new QueryCommand({
        TableName: env.logTable,
        KeyConditionExpression: "#d = :d",
        ExpressionAttributeNames: { "#d": "day" },
        ExpressionAttributeValues: { ":d": { S: utcDay } },
        ExclusiveStartKey: start,
      }),
    );
    for (const i of r.Items ?? []) {
      rows.push({
        at: s(i, "at"),
        session: s(i, "session"),
        role: s(i, "role"),
        question: s(i, "question"),
        answer: s(i, "answer"),
        card: i.card?.S,
        sources: s(i, "sources"),
        actions: s(i, "actions"),
        microUsd: Number(i.microUsd?.N ?? 0),
        device: i.device?.S,
        timeZone: i.timeZone?.S,
        from: i.from?.S,
        visitor: i.visitor?.S,
      });
    }
    start = r.LastEvaluatedKey;
  } while (start);
  return rows;
}

export async function handler(): Promise<{ day: string; sent: number }> {
  const day = yesterdayInCentral();
  // Logs are partitioned by UTC day; a Central day spans two of them.
  const [all, visits] = await Promise.all([Promise.all(utcDaysFor(day).map(rowsForUtcDay)).then((d) => d.flat()), visitsFor(day)]);
  const rows = all.filter((r) => centralDay(r.at) === day);
  // Quiet days (no visitors, no questions) send nothing.
  if (!rows.length && !visits.length) return { day, sent: 0 };

  const { subject, text, html } = formatDigest(day, rows, visits);
  await ses.send(
    new SendEmailCommand({
      FromEmailAddress: `Roshan's Portfolio <${env.from}>`,
      Destination: { ToAddresses: [env.to] },
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: "UTF-8" },
          Body: { Text: { Data: text, Charset: "UTF-8" }, Html: { Data: html, Charset: "UTF-8" } },
        },
      },
    }),
  );
  return { day, sent: rows.length + visits.length };
}
