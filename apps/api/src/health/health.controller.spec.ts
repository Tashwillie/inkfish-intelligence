import { describe, expect, it } from "vitest";
import { HealthController } from "./health.controller";

describe("HealthController", () => {
  it("reports the API and the empty rule pack", () => {
    const controller = new HealthController();
    expect(controller.health()).toEqual({
      status: "ok",
      service: "api",
      rulePackVersion: "0.0.0",
    });
  });
});
