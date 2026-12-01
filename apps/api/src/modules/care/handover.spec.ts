import { describe, expect, it } from "vitest";
import { validateBody, RecordBodyValidationError } from "./validate-body";

describe("handover body", () => {
  it("accepts a house handover with checks", () => {
    const body = validateBody("handover", {
      summary: "Quiet evening. No incidents.",
      from_shift: "Late",
      to_shift: "Night",
      medication_counted: true,
      keys_handed: true,
      petty_cash: false,
      sharps_locked: true,
      door_alarm: false,
      vehicle_keys: false,
    });
    expect(body.medication_counted).toBe(true);
    expect(body.from_shift).toBe("Late");
  });

  it("requires a summary", () => {
    expect(() => validateBody("handover", { medication_counted: true })).toThrow(RecordBodyValidationError);
  });
});
