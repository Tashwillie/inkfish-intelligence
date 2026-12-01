import { describe, expect, it } from "vitest";
import { SAFEGUARDING_TYPES } from "./safeguarding";
import { RecordBodyValidationError, validateBody } from "./validate-body";

describe("safeguarding records", () => {
  it("covers concern and complaint types", () => {
    expect(SAFEGUARDING_TYPES).toEqual(["safeguarding_concern", "complaint"]);
  });

  it("accepts safeguarding concern and complaint bodies", () => {
    expect(
      validateBody("safeguarding_concern", {
        what_happened: "Online contact from an unknown account.",
        category: "online",
        referred_to: "Social worker",
        progress: "open",
      }).category,
    ).toBe("online");
    expect(
      validateBody("complaint", {
        what_happened: "Asked for a later wifi cut-off.",
        complainant: "Avery",
        stage: "investigating",
        kind: "complaint",
      }).complainant,
    ).toBe("Avery");
  });

  it("requires category on concerns and complainant on complaints", () => {
    expect(() =>
      validateBody("safeguarding_concern", {
        what_happened: "A concern without a category.",
      }),
    ).toThrow(RecordBodyValidationError);
    expect(() =>
      validateBody("complaint", {
        what_happened: "A complaint without a complainant.",
      }),
    ).toThrow(RecordBodyValidationError);
  });
});
