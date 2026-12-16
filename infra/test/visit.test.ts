import { describe, expect, it } from "vitest";
import { visitorKey } from "../lambda/shared/http";
import { visitUpdate } from "../lambda/visit/index";
import { isAutomated, validateVisit } from "../lambda/visit/validate";

const ID = "0123456789abcdef0123";

describe("validateVisit", () => {
  it("accepts a page load and a view choice, keeping only well-formed context", () => {
    expect(validateVisit({ event: "load", visitor: ID, context: { device: "phone", from: "LinkedIn.com", visitor: "someone-elses-id-0000" } })).toEqual({
      event: "load",
      visitor: ID,
      context: { device: "phone", from: "linkedin.com" },
    });
    expect(validateVisit({ event: "view", role: "recruiter", visitor: ID })).toEqual({ event: "view", role: "recruiter", visitor: ID, context: {} });
  });

  it("rejects anything else", () => {
    expect(validateVisit({ event: "view", visitor: ID })).toBeNull(); // a view needs a role
    expect(validateVisit({ event: "click", visitor: ID })).toBeNull();
    expect(validateVisit({ event: "load", visitor: "short" })).toBeNull();
    expect(validateVisit("load")).toBeNull();
  });
});

describe("isAutomated", () => {
  it("skips crawlers, link previews and headless browsers", () => {
    expect(isAutomated("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isAutomated("Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/131.0")).toBe(true);
    expect(isAutomated("LinkedInBot/1.0")).toBe(true);
    expect(isAutomated(undefined)).toBe(true);
    expect(isAutomated("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1")).toBe(false);
  });
});

describe("visitUpdate", () => {
  const now = new Date("2026-12-15T15:00:00.000Z");

  it("counts a load and keeps the first device, time zone and referrer of the day", () => {
    const u = visitUpdate({ event: "load", visitor: ID, context: { device: "desktop", from: "linkedin.com" } }, now, 90);
    expect(u.UpdateExpression).toBe(
      "SET #first = if_not_exists(#first, :now), #last = :now, expiresAt = if_not_exists(expiresAt, :exp), #device = if_not_exists(#device, :device), #from = if_not_exists(#from, :from) ADD loads :one",
    );
    expect(u.ExpressionAttributeValues[":exp"]).toEqual({ N: String(Math.floor(now.getTime() / 1000) + 90 * 86400) });
  });

  it("adds a view choice to the set of views", () => {
    const u = visitUpdate({ event: "view", role: "explorer", visitor: ID, context: {} }, now, 90);
    expect(u.UpdateExpression).toContain("ADD #roles :role");
    expect(u.ExpressionAttributeValues[":role"]).toEqual({ SS: ["explorer"] });
  });

  it("stores the browser id hashed, the same way the chat log does", () => {
    expect(visitorKey(ID)).toMatch(/^[0-9a-f]{8}$/);
    expect(visitorKey(ID)).not.toContain(ID.slice(0, 8));
  });
});
