import { describe, expect, it } from "vitest";
import { PROTOCOL_STEPS } from "./missing-episodes";
import { validateBody } from "./validate-body";

describe("missing episodes", () => {
  it("defines the seven protocol steps from the design", () => {
    expect(PROTOCOL_STEPS.map((step) => step.id)).toEqual([
      "search",
      "call",
      "police",
      "manager_edt",
      "updates",
      "safe_and_well",
      "return_interview",
    ]);
  });

  it("accepts a live episode body with protocol and police pack", () => {
    const body = validateBody("missing_episode", {
      what_happened: "Door alarm. Search started.",
      reported_at: "2026-11-18T07:10:00.000Z",
      risk_level: "high",
      last_seen_wearing: "Grey hoodie",
      protocol_done: ["search"],
      live_log: ["2026-11-18T07:10:00.000Z|Episode started"],
    });
    expect(body.protocol_done).toEqual(["search"]);
  });
});
