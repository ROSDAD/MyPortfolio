import { describe, expect, it } from "vitest";
import { LIMITS, validateContact } from "../lambda/contact/validate";

const good = { name: "Ada", email: "ada@example.com", message: "Hello", token: "tok" };

describe("validateContact", () => {
  it("accepts a normal message and trims it", () => {
    const r = validateContact({ ...good, name: "  Ada  " });
    expect(r).toEqual({ ok: true, value: good });
  });

  it.each([
    ["not an object", "hi"],
    ["missing name", { ...good, name: "" }],
    ["name too long", { ...good, name: "x".repeat(LIMITS.name + 1) }],
    ["line break in name (header injection)", { ...good, name: "Ada\nBcc: x@y.z" }],
    ["bad email", { ...good, email: "ada@" }],
    ["email with space", { ...good, email: "a da@example.com" }],
    ["message too long", { ...good, message: "x".repeat(LIMITS.message + 1) }],
    ["missing Turnstile token", { ...good, token: "" }],
    ["non-string fields", { ...good, message: 42 }],
    ["honeypot filled", { ...good, website: "http://spam" }],
  ])("rejects %s", (_label, body) => {
    expect(validateContact(body).ok).toBe(false);
  });
});
