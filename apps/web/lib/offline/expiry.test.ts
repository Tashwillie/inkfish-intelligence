import { describe, expect, it } from "vitest";
import { DRAFT_TTL_MS } from "./types";
import { draftExpiresAt, isDraftExpired } from "./expiry";

describe("draft expiry", () => {
  it("expires after 12 hours", () => {
    const updatedAt = "2026-11-18T10:00:00.000Z";
    const now = Date.parse(updatedAt) + DRAFT_TTL_MS + 1;
    expect(isDraftExpired(updatedAt, now)).toBe(true);
    expect(isDraftExpired(updatedAt, Date.parse(updatedAt) + DRAFT_TTL_MS - 1)).toBe(false);
    expect(draftExpiresAt(updatedAt)).toBe("2026-11-18T22:00:00.000Z");
  });
});
