import { describe, expect, it } from "vitest";
import { reg45Text } from "./reg45";

describe("Reg 45 draft", () => {
  it("cites records under their Quality Standard and says not recorded when there are none", () => {
    const draft = reg45Text([
      { id: "00000000-0000-4000-8000-0000000000aa", standardCode: "QS1" },
      { id: "00000000-0000-4000-8000-0000000000aa", standardCode: "QS1" },
    ]);
    expect(draft.text).toContain("QS1 is evidenced by signed records [rec:00000000-0000-4000-8000-0000000000aa].");
    expect(draft.text).toContain("QS2: Not recorded.");
    expect(draft.citedRecordIds).toEqual(["00000000-0000-4000-8000-0000000000aa"]);
  });
});
