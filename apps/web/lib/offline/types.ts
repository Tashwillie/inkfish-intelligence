// T-026. FR-REC-4, NFR-2.

/** FR-REC-4 / NFR-2: drafts live on the device for at most 12 hours. */
export const DRAFT_TTL_MS = 12 * 60 * 60 * 1000;

export type DailyLogDraftPayload = {
  childId: string;
  occurredAt: string;
  whatHappened: string;
  childWords: string;
  staffPresent: string;
  notes: string;
  standards: readonly string[];
};

export type OfflineDraftRecord = {
  id: string;
  serverId: string | null;
  recordType: "daily_log";
  userId: string;
  tenantId: string;
  payload: DailyLogDraftPayload;
  updatedAt: string;
  createdAt: string;
  /** Server version last seen; used to spot a conflict on sync. */
  baseVersion: number | null;
  syncState: "local" | "queued" | "syncing" | "conflict";
  conflictServerPayload: DailyLogDraftPayload | null;
  conflictServerVersion: number | null;
};

export type SyncPhase = "online" | "offline" | "syncing";

export type SyncSnapshot = {
  phase: SyncPhase;
  draftCount: number;
  conflictCount: number;
  label: string;
};
