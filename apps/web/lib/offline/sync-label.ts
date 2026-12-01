import type { SyncPhase, SyncSnapshot } from "./types";

export function syncSnapshot(input: {
  online: boolean;
  syncing: boolean;
  draftCount: number;
  conflictCount: number;
  syncedAgoMs?: number | null;
}): SyncSnapshot {
  const phase: SyncPhase = !input.online ? "offline" : input.syncing ? "syncing" : "online";
  return {
    phase,
    draftCount: input.draftCount,
    conflictCount: input.conflictCount,
    label: labelFor(phase, input.draftCount, input.syncedAgoMs ?? null),
  };
}

function labelFor(phase: SyncPhase, draftCount: number, syncedAgoMs: number | null): string {
  if (phase === "offline") {
    if (draftCount <= 0) return "Offline";
    if (draftCount === 1) return "Offline · 1 draft saved on this tablet";
    return `Offline · ${draftCount} drafts saved on this tablet`;
  }
  if (phase === "syncing") {
    if (draftCount <= 0) return "Syncing…";
    if (draftCount === 1) return "Syncing 1 draft…";
    return `Syncing ${draftCount} drafts…`;
  }
  if (syncedAgoMs === null || syncedAgoMs < 0) return "Synced";
  if (syncedAgoMs < 60_000) return "Synced just now";
  const minutes = Math.max(1, Math.round(syncedAgoMs / 60_000));
  if (minutes === 1) return "Synced 1 min ago";
  return `Synced ${minutes} min ago`;
}
