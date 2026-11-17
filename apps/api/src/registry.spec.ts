import { describe, expect, it } from "vitest";
import { MVP_MODULES } from "./registry";

describe("MVP module registry", () => {
  it("lists the eleven core modules", () => {
    expect(MVP_MODULES).toEqual([
      "tenancy",
      "care",
      "child",
      "workforce",
      "learning",
      "compliance",
      "evidence",
      "ai-gateway",
      "integration",
      "mcp",
      "audit",
    ]);
  });
});
