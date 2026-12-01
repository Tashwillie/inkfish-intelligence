import { describe, expect, it } from "vitest";
import { thresholdStatus } from "./thresholds";

describe("notification thresholds", () => {
  it("is green below the limit, amber on it, red above, and missing when the count was not loaded", () => {
    expect(thresholdStatus(1, 3)).toBe("green");
    expect(thresholdStatus(3, 3)).toBe("amber");
    expect(thresholdStatus(4, 3)).toBe("red");
    expect(thresholdStatus(null, 3)).toBe("missing");
  });
});
