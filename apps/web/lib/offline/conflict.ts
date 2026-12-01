import type { DailyLogDraftPayload, OfflineDraftRecord } from "./types";

export type ConflictChoice = "mine" | "theirs";

export function applyConflictChoice(
  draft: OfflineDraftRecord,
  choice: ConflictChoice,
): OfflineDraftRecord {
  if (draft.syncState !== "conflict" || !draft.conflictServerPayload) {
    return draft;
  }
  if (choice === "theirs") {
    return {
      ...draft,
      payload: draft.conflictServerPayload,
      baseVersion: draft.conflictServerVersion,
      syncState: "local",
      conflictServerPayload: null,
      conflictServerVersion: null,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    ...draft,
    syncState: "queued",
    conflictServerPayload: null,
    conflictServerVersion: null,
    updatedAt: new Date().toISOString(),
  };
}

export function payloadsConflict(local: DailyLogDraftPayload, remote: DailyLogDraftPayload): boolean {
  return JSON.stringify(normalize(local)) !== JSON.stringify(normalize(remote));
}

function normalize(payload: DailyLogDraftPayload): DailyLogDraftPayload {
  return {
    childId: payload.childId,
    occurredAt: payload.occurredAt,
    whatHappened: payload.whatHappened.trim(),
    childWords: payload.childWords.trim(),
    staffPresent: payload.staffPresent.trim(),
    notes: payload.notes.trim(),
    standards: [...payload.standards].map((code) => code.toUpperCase()).sort(),
  };
}
