import { describe, expect, it } from "vitest";
import { visitUrlFrom } from "@/lib/visits";

describe("visitUrlFrom", () => {
  it("puts /visit next to /chat on the same API", () => {
    expect(visitUrlFrom("https://abc.execute-api.us-east-1.amazonaws.com/chat")).toBe("https://abc.execute-api.us-east-1.amazonaws.com/visit");
    expect(visitUrlFrom("http://localhost:8787/chat/")).toBe("http://localhost:8787/visit");
    expect(visitUrlFrom("")).toBe("");
  });
});
