import { describe, expect, it } from "vitest";
import { summaryText } from "./summaries";

describe("summary drafts", () => {
  it("cites every sentence and does not copy a name", () => {
    const summary = summaryText([
      { id: "00000000-0000-4000-8000-0000000000aa", type: "daily_log" },
      { id: "00000000-0000-4000-8000-0000000000bb", type: "handover" },
    ]);
    expect(summary.text).toContain("[rec:00000000-0000-4000-8000-0000000000aa]");
    expect(summary.text).toContain("[rec:00000000-0000-4000-8000-0000000000bb]");
    expect(summary.citedRecordIds).toHaveLength(2);
    expect(summary.text).not.toMatch(/[A-Z][a-z]+ [A-Z][a-z]+/);
  });

  it("says not recorded when there are no signed records", () => {
    expect(summaryText([]).text).toBe("Not recorded.");
  });
});
