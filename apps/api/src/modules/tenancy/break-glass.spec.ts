import { describe, expect, it } from "vitest";
import { BreakGlassRefused, planBreakGlass } from "./break-glass";

describe("break-glass plan", () => {
  it("requires approval, a reason and a short time limit", () => {
    const plan = planBreakGlass(
      { approvedBy: "Riley Owner", reason: "Restore one home after a failed migration.", minutes: 15 },
      new Date("2026-12-01T00:00:00.000Z"),
    );
    expect(plan.expiresAt).toBe("2026-12-01T00:15:00.000Z");
    expect(plan.statement).toContain("do not grant BYPASSRLS");
    expect(() => planBreakGlass({ approvedBy: "A", reason: "too short", minutes: 15 })).toThrow(BreakGlassRefused);
    expect(() =>
      planBreakGlass({ approvedBy: "Riley Owner", reason: "Restore one home after a failed migration.", minutes: 90 }),
    ).toThrow(/60 minutes/);
  });
});
