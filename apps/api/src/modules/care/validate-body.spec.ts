import { describe, expect, it } from "vitest";
import { RECORD_TYPES } from "./record-types";
import { recordSchemas } from "./record-schemas";
import { assertRecordBody, RecordBodyValidationError, validateBody } from "./validate-body";

describe("record body schemas", () => {
  it("has a schema for every record type", () => {
    expect(Object.keys(recordSchemas).sort()).toEqual([...RECORD_TYPES].sort());
  });

  it("accepts a daily log body from the new-log screen", () => {
    const body = validateBody("daily_log", {
      what_happened: "Walked to the park after tea.",
      child_words: "I want to see my brother more.",
      staff_present: "Pat Ellison",
    });
    expect(body.what_happened).toBe("Walked to the park after tea.");
  });

  it("rejects an unknown field and a missing required field", () => {
    expect(() => validateBody("incident", { what_happened: "A fall.", severity: "low", invented: true })).toThrow(
      RecordBodyValidationError,
    );
    expect(() => assertRecordBody("incident", { what_happened: "A fall." })).toThrow(/severity/);
  });

  it("rejects an unsupported record type", () => {
    expect(() => assertRecordBody("diary", { what_happened: "x" })).toThrow(/not supported/);
  });
});
