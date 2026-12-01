import { describe, expect, it } from "vitest";
import { rollupStandards, type ReadinessResult } from "./readiness";

const base: ReadinessResult = {
  ruleCode: "QS1-DAILY-LOG",
  standardCode: "QS1",
  description: "Each child has a signed daily log every day.",
  regulationReference: "CHR-2015-6",
  regulationVerified: true,
  scopeType: "child",
  scopeId: "child-1",
  homeId: "home-1",
  status: "green",
  explanation: "A signed daily log is on file for this day.",
  evidenceRecordIds: ["log-1"],
};

describe("readiness rollup", () => {
  it("uses the worst status and keeps a standard with no results empty", () => {
    const standards = rollupStandards([
      base,
      { ...base, scopeId: "child-2", status: "red", evidenceRecordIds: [] },
      { ...base, ruleCode: "QS8-SUPERVISION", standardCode: "QS8", status: "amber" },
    ]);
    expect(standards.find((item) => item.code === "QS1")?.status).toBe("red");
    expect(standards.find((item) => item.code === "QS8")?.status).toBe("amber");
    expect(standards.find((item) => item.code === "QS3")?.status).toBe("none");
    expect(standards.find((item) => item.code === "QS1")?.red).toBe(1);
  });
});
