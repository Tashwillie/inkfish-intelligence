import { describe, expect, it } from "vitest";
import { applyConflictChoice, payloadsConflict } from "./conflict";
import type { OfflineDraftRecord } from "./types";

const draft: OfflineDraftRecord = {
  id: "d1",
  serverId: "s1",
  recordType: "daily_log",
  userId: "u1",
  tenantId: "t1",
  payload: {
    childId: "c1",
    occurredAt: "2026-11-18T17:00:00.000Z",
    whatHappened: "Mine",
    childWords: "",
    staffPresent: "",
    notes: "",
    standards: ["QS1"],
  },
  updatedAt: "2026-11-18T17:00:00.000Z",
  createdAt: "2026-11-18T17:00:00.000Z",
  baseVersion: 1,
  syncState: "conflict",
  conflictServerPayload: {
    childId: "c1",
    occurredAt: "2026-11-18T17:05:00.000Z",
    whatHappened: "Theirs",
    childWords: "",
    staffPresent: "",
    notes: "",
    standards: ["QS1"],
  },
  conflictServerVersion: 2,
};

describe("conflict resolution", () => {
  it("keeps the local draft when choosing mine", () => {
    const next = applyConflictChoice(draft, "mine");
    expect(next.payload.whatHappened).toBe("Mine");
    expect(next.syncState).toBe("queued");
    expect(next.conflictServerPayload).toBeNull();
  });

  it("takes the server draft when choosing theirs", () => {
    const next = applyConflictChoice(draft, "theirs");
    expect(next.payload.whatHappened).toBe("Theirs");
    expect(next.baseVersion).toBe(2);
    expect(next.syncState).toBe("local");
  });

  it("detects differing payloads", () => {
    expect(payloadsConflict(draft.payload, draft.conflictServerPayload!)).toBe(true);
    expect(payloadsConflict(draft.payload, draft.payload)).toBe(false);
  });
});
