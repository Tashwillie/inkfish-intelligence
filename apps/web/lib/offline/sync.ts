// T-026. FR-REC-4. Push queued drafts when the connection returns.

import { applyConflictChoice, payloadsConflict, type ConflictChoice } from "./conflict";
import { getDraft, listDrafts, removeDraft, saveDraftRecord } from "./drafts-store";
import type { DailyLogDraftPayload, OfflineDraftRecord } from "./types";

export type SyncApi = {
  createDraft: (payload: DailyLogDraftPayload) => Promise<{ id: string; currentVersion: number; body: Record<string, unknown> }>;
  updateDraft: (
    serverId: string,
    payload: DailyLogDraftPayload,
  ) => Promise<{ id: string; currentVersion: number; body: Record<string, unknown> }>;
  getDraft: (
    serverId: string,
  ) => Promise<{ id: string; currentVersion: number; body: Record<string, unknown>; status: string } | null>;
};

export async function flushQueuedDrafts(input: {
  keyMaterial: string;
  userId: string;
  api: SyncApi;
}): Promise<{ synced: number; conflicts: number }> {
  const drafts = await listDrafts(input.keyMaterial, input.userId);
  let synced = 0;
  let conflicts = 0;
  for (const draft of drafts) {
    if (draft.syncState !== "queued" && draft.syncState !== "local") continue;
    const working: OfflineDraftRecord = { ...draft, syncState: "syncing" };
    await saveDraftRecord(input.keyMaterial, working);
    try {
      if (draft.serverId) {
        const remote = await input.api.getDraft(draft.serverId);
        if (remote && remote.status === "draft") {
          const remotePayload = bodyToPayload(remote.body, draft.payload);
          const versionMoved =
            draft.baseVersion !== null && remote.currentVersion !== draft.baseVersion;
          if (versionMoved && payloadsConflict(draft.payload, remotePayload)) {
            await saveDraftRecord(input.keyMaterial, {
              ...draft,
              syncState: "conflict",
              conflictServerPayload: remotePayload,
              conflictServerVersion: remote.currentVersion,
            });
            conflicts += 1;
            continue;
          }
        }
        const updated = await input.api.updateDraft(draft.serverId, draft.payload);
        await saveDraftRecord(input.keyMaterial, {
          ...draft,
          serverId: updated.id,
          baseVersion: updated.currentVersion,
          syncState: "local",
          conflictServerPayload: null,
          conflictServerVersion: null,
        });
        synced += 1;
      } else {
        const created = await input.api.createDraft(draft.payload);
        await saveDraftRecord(input.keyMaterial, {
          ...draft,
          serverId: created.id,
          baseVersion: created.currentVersion,
          syncState: "local",
          conflictServerPayload: null,
          conflictServerVersion: null,
        });
        synced += 1;
      }
    } catch {
      await saveDraftRecord(input.keyMaterial, { ...draft, syncState: "queued" });
    }
  }
  return { synced, conflicts };
}

export async function resolveDraftConflict(input: {
  keyMaterial: string;
  draftId: string;
  choice: ConflictChoice;
  api: SyncApi;
}): Promise<OfflineDraftRecord | null> {
  const draft = await getDraft(input.keyMaterial, input.draftId);
  if (!draft) return null;
  const resolved = applyConflictChoice(draft, input.choice);
  if (input.choice === "theirs") {
    await saveDraftRecord(input.keyMaterial, resolved);
    return resolved;
  }
  await saveDraftRecord(input.keyMaterial, { ...resolved, syncState: "queued" });
  if (resolved.serverId) {
    const updated = await input.api.updateDraft(resolved.serverId, resolved.payload);
    const next = {
      ...resolved,
      baseVersion: updated.currentVersion,
      syncState: "local" as const,
    };
    await saveDraftRecord(input.keyMaterial, next);
    return next;
  }
  const created = await input.api.createDraft(resolved.payload);
  const next = {
    ...resolved,
    serverId: created.id,
    baseVersion: created.currentVersion,
    syncState: "local" as const,
  };
  await saveDraftRecord(input.keyMaterial, next);
  return next;
}

export async function discardSyncedDraft(keyMaterial: string, id: string): Promise<void> {
  await removeDraft(id);
}

function bodyToPayload(
  body: Record<string, unknown>,
  fallback: DailyLogDraftPayload,
): DailyLogDraftPayload {
  return {
    childId: fallback.childId,
    occurredAt: fallback.occurredAt,
    whatHappened: typeof body.what_happened === "string" ? body.what_happened : fallback.whatHappened,
    childWords: typeof body.child_words === "string" ? body.child_words : "",
    staffPresent: typeof body.staff_present === "string" ? body.staff_present : "",
    notes: typeof body.notes === "string" ? body.notes : "",
    standards: fallback.standards,
  };
}
