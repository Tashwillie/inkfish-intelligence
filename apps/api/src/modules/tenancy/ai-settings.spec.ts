import { describe, expect, it } from "vitest";
import { readAiEnabled } from "./ai-settings";

describe("AI setting", () => {
  it("stays on until someone turns it off", () => {
    expect(readAiEnabled({})).toBe(true);
    expect(readAiEnabled({ aiEnabled: false })).toBe(false);
    expect(readAiEnabled({ aiEnabled: true })).toBe(true);
  });
});
