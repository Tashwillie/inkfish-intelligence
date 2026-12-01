import { describe, expect, it } from "vitest";
import { HEALTH_EDUCATION_TYPES, KEY_WORK_TYPES, labelCareNoteType } from "./care-notes";
import { validateBody, RecordBodyValidationError } from "./validate-body";

describe("care notes", () => {
  it("covers health, education, key work, family time and voice types", () => {
    expect(HEALTH_EDUCATION_TYPES).toEqual(["health", "education"]);
    expect(KEY_WORK_TYPES).toEqual(["key_work", "family_time", "voice_of_child"]);
    expect(labelCareNoteType("voice_of_child")).toBe("Voice of the child");
  });

  it("accepts health and education bodies", () => {
    expect(
      validateBody("health", {
        what_happened: "Optician appointment.",
        appointment_type: "Optician",
      }).appointment_type,
    ).toBe("Optician");
    expect(
      validateBody("education", {
        what_happened: "Attended school.",
        attendance: "present",
        setting: "Year 9",
      }).attendance,
    ).toBe("present");
  });

  it("accepts key work, family time and voice bodies", () => {
    expect(
      validateBody("key_work", {
        what_happened: "Talked about family.",
        child_words: "I want to see my brother more.",
      }).child_words,
    ).toBe("I want to see my brother more.");
    expect(
      validateBody("family_time", {
        what_happened: "Phone call with Nan.",
        who_with: "Nan",
      }).who_with,
    ).toBe("Nan");
    expect(
      validateBody("voice_of_child", {
        child_words: "Can we have pizza night on Fridays?",
        context: "House meeting",
      }).child_words,
    ).toContain("pizza");
  });

  it("requires who_with for family time", () => {
    expect(() =>
      validateBody("family_time", {
        what_happened: "A visit.",
      }),
    ).toThrow(RecordBodyValidationError);
  });
});
