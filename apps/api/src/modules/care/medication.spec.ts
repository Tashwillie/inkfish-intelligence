import { describe, expect, it } from "vitest";
import { validateBody, RecordBodyValidationError } from "./validate-body";

describe("medication MAR", () => {
  it("accepts a dual-signature administration body", () => {
    const body = validateBody("medication_event", {
      medication_name: "Medicine A",
      dose: "As labelled",
      outcome: "given",
      given_by: "Pat Ellison",
      second_checker: "Robin Shaw",
      scheduled_at: "2026-11-23T08:00:00.000Z",
      notes: "Taken with water.",
    });
    expect(body.outcome).toBe("given");
    expect(body.second_checker).toBe("Robin Shaw");
  });

  it("accepts PRN and error outcomes", () => {
    expect(
      validateBody("medication_event", {
        medication_name: "PRN medicine",
        dose: "As labelled",
        outcome: "prn",
        given_by: "Pat Ellison",
        second_checker: "Robin Shaw",
        is_prn: true,
        reason: "Within protocol.",
      }).is_prn,
    ).toBe(true);
    expect(
      validateBody("medication_event", {
        medication_name: "Medicine B",
        dose: "As labelled",
        outcome: "error",
        given_by: "Pat Ellison",
        second_checker: "Alex Morgan",
        reason: "Wrong time recorded.",
      }).outcome,
    ).toBe("error");
  });

  it("requires both signatures", () => {
    expect(() =>
      validateBody("medication_event", {
        medication_name: "Medicine A",
        dose: "As labelled",
        outcome: "given",
        given_by: "Pat Ellison",
      }),
    ).toThrow(RecordBodyValidationError);
  });
});
