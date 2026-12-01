import { describe, expect, it } from "vitest";
import { citedAnswer } from "./ask";

describe("cited answers", () => {
  it("cites each record and does not invent a name", () => {
    const answer = citedAnswer(["00000000-0000-4000-8000-0000000000aa", "00000000-0000-4000-8000-0000000000aa"]);
    expect(answer.state).toBe("draft");
    if (answer.state !== "draft") return;
    expect(answer.text).toContain("[rec:00000000-0000-4000-8000-0000000000aa]");
    expect(answer.sources).toEqual(["00000000-0000-4000-8000-0000000000aa"]);
    expect(answer.text).not.toMatch(/[A-Z][a-z]+ [A-Z][a-z]+/);
  });

  it("claims nothing when no record matches", () => {
    expect(citedAnswer([])).toEqual({ state: "no_sources" });
  });
});
