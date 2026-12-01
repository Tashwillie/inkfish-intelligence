// T-026. FR-REC-4. Encrypted IndexedDB draft store.

import { decryptJson, encryptJson, importDraftKey } from "./crypto";
import { isDraftExpired } from "./expiry";
import type { DailyLogDraftPayload, OfflineDraftRecord } from "./types";

const DB_NAME = "inkfish-offline";
const DB_VERSION = 1;
const STORE = "drafts";

type StoredRow = {
  id: string;
  userId: string;
  tenantId: string;
  updatedAt: string;
  sealed: string;
};

export async function upsertDailyLogDraft(input: {
  keyMaterial: string;
  userId: string;
  tenantId: string;
  id?: string;
  serverId?: string | null;
  baseVersion?: number | null;
  payload: DailyLogDraftPayload;
  syncState?: OfflineDraftRecord["syncState"];
}): Promise<OfflineDraftRecord> {
  const key = await importDraftKey(input.keyMaterial);
  const now = new Date().toISOString();
  const existing = input.id ? await getDraft(input.keyMaterial, input.id) : null;
  const record: OfflineDraftRecord = {
    id: input.id ?? globalThis.crypto.randomUUID(),
    serverId: input.serverId ?? existing?.serverId ?? null,
    recordType: "daily_log",
    userId: input.userId,
    tenantId: input.tenantId,
    payload: input.payload,
    updatedAt: now,
    createdAt: existing?.createdAt ?? now,
    baseVersion: input.baseVersion ?? existing?.baseVersion ?? null,
    syncState: input.syncState ?? "queued",
    conflictServerPayload: existing?.conflictServerPayload ?? null,
    conflictServerVersion: existing?.conflictServerVersion ?? null,
  };
  await putRow(record, key);
  return record;
}

export async function listDrafts(keyMaterial: string, userId: string): Promise<OfflineDraftRecord[]> {
  const key = await importDraftKey(keyMaterial);
  const db = await openDb();
  const rows = await readAll(db);
  const alive: OfflineDraftRecord[] = [];
  for (const row of rows) {
    if (row.userId !== userId) continue;
    if (isDraftExpired(row.updatedAt)) {
      await deleteRow(db, row.id);
      continue;
    }
    try {
      const draft = await decryptJson<OfflineDraftRecord>(row.sealed, key);
      if (draft.userId !== userId) continue;
      if (isDraftExpired(draft.updatedAt)) {
        await deleteRow(db, draft.id);
        continue;
      }
      alive.push(draft);
    } catch {
      await deleteRow(db, row.id);
    }
  }
  return alive.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getDraft(keyMaterial: string, id: string): Promise<OfflineDraftRecord | null> {
  const key = await importDraftKey(keyMaterial);
  const db = await openDb();
  const row = await readOne(db, id);
  if (!row) return null;
  if (isDraftExpired(row.updatedAt)) {
    await deleteRow(db, id);
    return null;
  }
  try {
    const draft = await decryptJson<OfflineDraftRecord>(row.sealed, key);
    if (isDraftExpired(draft.updatedAt)) {
      await deleteRow(db, id);
      return null;
    }
    return draft;
  } catch {
    await deleteRow(db, id);
    return null;
  }
}

export async function saveDraftRecord(keyMaterial: string, draft: OfflineDraftRecord): Promise<void> {
  const key = await importDraftKey(keyMaterial);
  await putRow(draft, key);
}

export async function removeDraft(id: string): Promise<void> {
  const db = await openDb();
  await deleteRow(db, id);
}

export async function purgeExpiredDrafts(): Promise<number> {
  const db = await openDb();
  const rows = await readAll(db);
  let removed = 0;
  for (const row of rows) {
    if (isDraftExpired(row.updatedAt)) {
      await deleteRow(db, row.id);
      removed += 1;
    }
  }
  return removed;
}

async function putRow(draft: OfflineDraftRecord, key: CryptoKey): Promise<void> {
  const sealed = await encryptJson(draft, key);
  const db = await openDb();
  const row: StoredRow = {
    id: draft.id,
    userId: draft.userId,
    tenantId: draft.tenantId,
    updatedAt: draft.updatedAt,
    sealed,
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not save the draft."));
    tx.objectStore(STORE).put(row);
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("userId", "userId", { unique: false });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open offline storage."));
  });
}

function readAll(db: IDBDatabase): Promise<StoredRow[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve((request.result as StoredRow[]) ?? []);
    request.onerror = () => reject(request.error ?? new Error("Could not read drafts."));
  });
}

function readOne(db: IDBDatabase, id: string): Promise<StoredRow | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(id);
    request.onsuccess = () => resolve((request.result as StoredRow | undefined) ?? null);
    request.onerror = () => reject(request.error ?? new Error("Could not read the draft."));
  });
}

function deleteRow(db: IDBDatabase, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not delete the draft."));
    tx.objectStore(STORE).delete(id);
  });
}
