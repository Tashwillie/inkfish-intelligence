import { describe, expect, it } from "vitest";
import { actionDueDays, judgeFacts } from "./judge";

describe("compliance judgements", () => {
  it("marks a closed day with no log as red and a future plan as green", () => {
    const results = judgeFacts({
      today: "2026-12-01",
      logDay: "2026-11-30",
      children: [
        {
          id: "child-1",
          homeId: "home-1",
          dailyLogIds: [],
          planDueOn: "2027-03-01",
          planId: "plan-1",
        },
      ],
      homes: [
        {
          id: "home-1",
          supervisionDueOn: "2026-12-10",
          supervisionId: "sup-1",
          trainingState: "overdue",
          trainingEvidenceIds: ["cert-1"],
        },
      ],
    });
    const byCode = new Map(results.map((item) => [item.ruleCode, item.outcome.status]));
    expect(byCode.get("QS1-DAILY-LOG")).toBe("red");
    expect(byCode.get("QS9-PLAN-REVIEW")).toBe("green");
    expect(byCode.get("QS8-SUPERVISION")).toBe("amber");
    expect(byCode.get("QS8-TRAINING")).toBe("red");
    expect(actionDueDays("red")).toBe(7);
    expect(actionDueDays("green")).toBeNull();
    expect(
      results.every((item) => !item.outcome.explanation.match(/[A-Z][a-z]+ [A-Z][a-z]+/)),
    ).toBe(true);
  });
});
