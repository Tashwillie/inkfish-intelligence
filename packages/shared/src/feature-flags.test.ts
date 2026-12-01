import { describe, expect, it } from "vitest";
import { isMedicationMarEnabled } from "./feature-flags";

describe("medication MAR feature flag", () => {
  it("is off in production unless explicitly enabled", () => {
    expect(isMedicationMarEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(isMedicationMarEnabled({ NODE_ENV: "production", FEATURE_MEDICATION_MAR: "true" })).toBe(true);
    expect(isMedicationMarEnabled({ NODE_ENV: "production", FEATURE_MEDICATION_MAR: "false" })).toBe(false);
  });

  it("is on in development by default", () => {
    expect(isMedicationMarEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isMedicationMarEnabled({ NODE_ENV: "development", FEATURE_MEDICATION_MAR: "false" })).toBe(false);
  });
});
