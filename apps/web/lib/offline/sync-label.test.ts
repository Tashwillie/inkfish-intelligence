import { describe, expect, it } from "vitest";
import { syncSnapshot } from "./sync-label";

describe("sync snapshot labels", () => {
  it("describes offline drafts on the tablet", () => {
    expect(syncSnapshot({ online: false, syncing: false, draftCount: 3, conflictCount: 0 }).label).toBe(
      "Offline · 3 drafts saved on this tablet",
    );
  });

  it("describes syncing and online quiet states", () => {
    expect(syncSnapshot({ online: true, syncing: true, draftCount: 2, conflictCount: 0 }).label).toBe(
      "Syncing 2 drafts…",
    );
    expect(syncSnapshot({ online: true, syncing: false, draftCount: 0, conflictCount: 0, syncedAgoMs: 60_000 }).label).toBe(
      "Synced 1 min ago",
    );
  });
});
