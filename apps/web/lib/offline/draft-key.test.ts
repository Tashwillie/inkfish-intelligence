import { describe, expect, it } from "vitest";
import { offlineDraftKeyMaterial } from "./draft-key";

describe("offline draft key", () => {
  it("is stable for the same person and different across people", () => {
    const a = offlineDraftKeyMaterial("tenant-a", "user-a");
    const again = offlineDraftKeyMaterial("tenant-a", "user-a");
    const b = offlineDraftKeyMaterial("tenant-a", "user-b");
    expect(a).toBe(again);
    expect(a).not.toBe(b);
  });
});
