// Daily digest: emails yesterday's assistant conversations to Roshan, as an HTML
// email (plain text as the fallback). "Yesterday" is the calendar day in Texas
// (America/Chicago), and every time is shown in Central time. Runs once a day from
// an EventBridge schedule; sends nothing on quiet days.
import { DynamoDBClient, QueryCommand, type AttributeValue } from "@aws-sdk/client-dynamodb";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

const env = {
  logTable: process.env.LOG_TABLE_NAME!,
  to: process.env.DIGEST_TO!,
  from: process.env.DIGEST_FROM!,
};

export const DIGEST_TIME_ZONE = "America/Chicago";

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
}

// ---- Dates and times in Central time ----------------------------------------

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: DIGEST_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const timeFormat = new Intl.DateTimeFormat("en-US", { timeZone: DIGEST_TIME_ZONE, hour: "numeric", minute: "2-digit", timeZoneName: "short" });
const longDayFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" });
const shortDayFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });

const instant = (at: string) => new Date(at.split("#")[0]!);

/** The Central-time calendar day (YYYY-MM-DD) of a logged time. */
export const centralDay = (at: string | Date) => dayFormat.format(typeof at === "string" ? instant(at) : at);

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

interface Session {
  id: string;
  role: string;
  rows: LoggedExchange[];
}

/** Sessions in the order they started, each with its questions in time order. */
export function groupSessions(rows: LoggedExchange[]): Session[] {
  const map = new Map<string, Session>();
  for (const r of [...rows].sort((a, b) => a.at.localeCompare(b.at))) {
    const s = map.get(r.session) ?? { id: r.session, role: r.role, rows: [] };
    s.rows.push(r);
    map.set(r.session, s);
  }
  return [...map.values()];
}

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

export function formatDigest(day: string, rows: LoggedExchange[]): { subject: string; text: string; html: string } {
  const sessions = groupSessions(rows);
  const usd = rows.reduce((sum, r) => sum + r.microUsd, 0) / 1_000_000;
  const dateLabel = longDayFormat.format(new Date(`${day}T12:00:00Z`));
  const recruiters = sessions.filter((s) => s.role === "recruiter").length;
  const summary = `${plural(rows.length, "question")} from ${plural(sessions.length, "visitor")} (${recruiters} recruiter, ${sessions.length - recruiters} explorer). Estimated model cost: $${usd.toFixed(4)}.`;
  // Which day's chats, first, so it reads at a glance in an inbox list.
  const subject = `Roshan's Assistant: chats from ${shortDayFormat.format(new Date(`${day}T12:00:00Z`))} · ${plural(rows.length, "question")}, ${plural(sessions.length, "visitor")}${recruiters ? ` (${recruiters} recruiter${recruiters === 1 ? "" : "s"})` : ""}`;

  // Plain text, for mail apps that don't show HTML.
  const text: string[] = [`Roshan's Assistant: ${dateLabel} (Central time)`, summary, ""];
  sessions.forEach((s, i) => {
    const first = s.rows[0]!;
    text.push("━".repeat(48));
    text.push(`VISITOR ${i + 1} · ${roleStyle(s.role).label} view · ${centralTime(first.at)}`);
    text.push(whereLine(first));
    text.push("━".repeat(48));
    for (const r of s.rows) {
      text.push(`[${centralTime(r.at)}] Q: ${r.question}`);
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
    `<td style="padding:0 18px 0 0;"><div style="font-size:22px;font-weight:700;color:#fff;">${esc(String(value))}</div><div style="font-size:12px;color:#c7d2e0;">${esc(label)}</div></td>`;

  const sessionHtml = sessions
    .map((s, i) => {
      const st = roleStyle(s.role);
      const first = s.rows[0]!;
      const last = s.rows[s.rows.length - 1]!;
      const span = s.rows.length > 1 ? `${centralTime(first.at).replace(/ C[SD]T$/, "")} – ${centralTime(last.at)}` : centralTime(first.at);
      const exchanges = s.rows
        .map((r) => {
          const card = parseCard(r.card);
          const cardHtml = card
            ? `<div style="margin-top:8px;padding:10px 12px;border:1px solid #e3e6ea;border-radius:8px;background:#fff;"><div style="font-weight:600;font-size:13px;margin-bottom:4px;">${esc(card.title)}</div><ul style="margin:0;padding-left:18px;font-size:13px;color:#333;">${card.points.map((p) => `<li style="margin:2px 0;">${esc(p)}</li>`).join("")}</ul></div>`
            : "";
          const meta = [r.sources && `Sources: ${r.sources}`, r.actions && `Links: ${r.actions}`].filter(Boolean).join("  ·  ");
          return `
          <tr><td style="padding:10px 0 0;">
            <div style="font-size:11px;color:#888;margin-bottom:3px;">${esc(centralTime(r.at))}</div>
            <div style="display:inline-block;max-width:92%;padding:8px 12px;border-radius:12px 12px 12px 2px;background:${st.tint};color:#111;font-size:14px;font-weight:600;">${esc(r.question)}</div>
          </td></tr>
          <tr><td style="padding:6px 0 0 18px;">
            <div style="padding:9px 12px;border-radius:12px 12px 2px 12px;background:#f4f5f7;color:#222;font-size:14px;line-height:1.5;">${esc(r.answer)}${cardHtml}</div>
            ${meta ? `<div style="font-size:11px;color:#999;margin-top:4px;">${esc(meta)}</div>` : ""}
          </td></tr>`;
        })
        .join("");
      return `
      <tr><td style="padding:0 0 18px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;background:#fff;border:1px solid #e3e6ea;border-left:5px solid ${st.color};border-radius:10px;">
          <tr><td style="padding:14px 16px 4px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
              <td style="font-size:16px;font-weight:700;color:#111;">Visitor ${i + 1}
                <span style="display:inline-block;margin-left:8px;padding:2px 9px;border-radius:999px;background:${st.color};color:#fff;font-size:11px;font-weight:600;vertical-align:middle;">${esc(st.label)}</span>
              </td>
              <td align="right" style="font-size:12px;color:#666;white-space:nowrap;">${esc(span)} · ${esc(plural(s.rows.length, "question"))}</td>
            </tr></table>
            <div style="font-size:12px;color:#555;margin-top:6px;">${esc(whereLine(first))}</div>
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
        <div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#8fa3bf;">Roshan's Assistant · Daily digest</div>
        <div style="font-size:20px;font-weight:700;color:#fff;margin:4px 0 14px;">${esc(dateLabel)} <span style="font-size:13px;font-weight:400;color:#8fa3bf;">(Central time)</span></div>
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          ${stat(rows.length, rows.length === 1 ? "question" : "questions")}${stat(sessions.length, sessions.length === 1 ? "visitor" : "visitors")}${stat(recruiters, "recruiter")}${stat(sessions.length - recruiters, "explorer")}${stat(`$${usd.toFixed(4)}`, "model cost")}
        </tr></table>
      </td></tr>
      <tr><td style="padding:18px 16px 4px;background:#eef1f5;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${sessionHtml}</table>
      </td></tr>
      <tr><td style="padding:4px 16px 20px;font-size:11px;color:#8a94a3;text-align:center;">
        Where: the device and browser time zone (a rough region) and the referring site, as sent by the visitor's browser. No names or IP addresses are kept. Logs are deleted after 90 days.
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
      });
    }
    start = r.LastEvaluatedKey;
  } while (start);
  return rows;
}

export async function handler(): Promise<{ day: string; sent: number }> {
  const day = yesterdayInCentral();
  // Logs are partitioned by UTC day; a Central day spans two of them.
  const all = (await Promise.all(utcDaysFor(day).map(rowsForUtcDay))).flat();
  const rows = all.filter((r) => centralDay(r.at) === day);
  if (!rows.length) return { day, sent: 0 };

  const { subject, text, html } = formatDigest(day, rows);
  await ses.send(
    new SendEmailCommand({
      FromEmailAddress: `Roshan's Assistant <${env.from}>`,
      Destination: { ToAddresses: [env.to] },
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: "UTF-8" },
          Body: { Text: { Data: text, Charset: "UTF-8" }, Html: { Data: html, Charset: "UTF-8" } },
        },
      },
    }),
  );
  return { day, sent: rows.length };
}
