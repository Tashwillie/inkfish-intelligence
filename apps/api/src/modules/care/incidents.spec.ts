import { describe, expect, it } from "vitest";
import { INCIDENT_RECORD_TYPES } from "./incidents";

describe("incidents module", () => {
  it("covers incident, physical intervention and missing episode types", () => {
    expect(INCIDENT_RECORD_TYPES).toEqual([
      "incident",
      "physical_intervention",
      "missing_episode",
    ]);
  });
});
