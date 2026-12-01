import { describe, expect, it } from "vitest";
import { phaseCopy, promptsFor } from "./ai-dock-prompts";

describe("AI dock prompts", () => {
  it("changes the three prompts with the page", () => {
    expect(promptsFor("House dashboard")[0]).toBe("Draft the shift summary");
    expect(promptsFor("Reg 45 review")[0]).toBe("Which standards are not recorded?");
    expect(promptsFor("States")[0]).toBe("What needs my attention today?");
  });

  it("names each state without claiming a fact", () => {
    expect(phaseCopy("no_sources")).toContain("Nothing is claimed");
    expect(phaseCopy("offline")).toContain("Nothing was sent");
    expect(phaseCopy("idle")).not.toMatch(/[A-Z][a-z]+ [A-Z][a-z]+/);
  });
});
