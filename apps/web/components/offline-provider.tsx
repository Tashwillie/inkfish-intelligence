"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
  type ReactNode,
} from "react";
import { getOfflineDraftKey } from "../app/logs/offline-key-action";
import { listDrafts, purgeExpiredDrafts, upsertDailyLogDraft } from "../lib/offline/drafts-store";
import { resolveDraftConflict, flushQueuedDrafts, type SyncApi } from "../lib/offline/sync";
import { syncSnapshot } from "../lib/offline/sync-label";
import type { ConflictChoice } from "../lib/offline/conflict";
import type { DailyLogDraftPayload, OfflineDraftRecord, SyncSnapshot } from "../lib/offline/types";

type OfflineContextValue = {
  ready: boolean;
  snapshot: SyncSnapshot;
  drafts: readonly OfflineDraftRecord[];
  saveLocalDraft: (input: {
    id?: string;
    payload: DailyLogDraftPayload;
    serverId?: string | null;
    baseVersion?: number | null;
  }) => Promise<OfflineDraftRecord | null>;
  syncNow: () => Promise<void>;
  resolveConflict: (draftId: string, choice: ConflictChoice) => Promise<void>;
};

const OfflineContext = createContext<OfflineContextValue | null>(null);

export function OfflineProvider({
  children,
  syncApi,
}: {
  children: ReactNode;
  syncApi?: SyncApi;
}) {
  const [ready, setReady] = useState(false);
  const [keyMaterial, setKeyMaterial] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [drafts, setDrafts] = useState<OfflineDraftRecord[]>([]);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);

  const refresh = useCallback(async (material: string, uid: string) => {
    await purgeExpiredDrafts();
    const next = await listDrafts(material, uid);
    setDrafts(next);
  }, []);

  const onOnline = useEffectEvent(() => setOnline(true));
  const onOffline = useEffectEvent(() => setOnline(false));

  useEffect(() => {
    setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const key = await getOfflineDraftKey();
      if (cancelled) return;
      if (!key) {
        setReady(true);
        return;
      }
      setKeyMaterial(key.keyMaterial);
      setUserId(key.userId);
      setTenantId(key.tenantId);
      await refresh(key.keyMaterial, key.userId);
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const syncNow = useCallback(async () => {
    if (!keyMaterial || !userId || !syncApi || !online) return;
    setSyncing(true);
    try {
      await flushQueuedDrafts({ keyMaterial, userId, api: syncApi });
      await refresh(keyMaterial, userId);
      setSyncedAt(Date.now());
    } finally {
      setSyncing(false);
    }
  }, [keyMaterial, userId, syncApi, online, refresh]);

  useEffect(() => {
    if (!ready || !online || !keyMaterial || !userId || !syncApi) return;
    const queued = drafts.some((draft) => draft.syncState === "queued");
    if (!queued) return;
    void syncNow();
  }, [ready, online, keyMaterial, userId, syncApi, drafts, syncNow]);

  const saveLocalDraft = useCallback(
    async (input: {
      id?: string;
      payload: DailyLogDraftPayload;
      serverId?: string | null;
      baseVersion?: number | null;
    }) => {
      if (!keyMaterial || !userId || !tenantId) return null;
      const saved = await upsertDailyLogDraft({
        keyMaterial,
        userId,
        tenantId,
        payload: input.payload,
        syncState: "queued",
        ...(input.id ? { id: input.id } : {}),
        ...(input.serverId !== undefined ? { serverId: input.serverId } : {}),
        ...(input.baseVersion !== undefined ? { baseVersion: input.baseVersion } : {}),
      });
      await refresh(keyMaterial, userId);
      return saved;
    },
    [keyMaterial, userId, tenantId, online, refresh],
  );

  const resolveConflict = useCallback(
    async (draftId: string, choice: ConflictChoice) => {
      if (!keyMaterial || !syncApi) return;
      setSyncing(true);
      try {
        await resolveDraftConflict({ keyMaterial, draftId, choice, api: syncApi });
        if (userId) await refresh(keyMaterial, userId);
        setSyncedAt(Date.now());
      } finally {
        setSyncing(false);
      }
    },
    [keyMaterial, syncApi, userId, refresh],
  );

  const snapshot = syncSnapshot({
    online,
    syncing,
    draftCount: drafts.length,
    conflictCount: drafts.filter((draft) => draft.syncState === "conflict").length,
    syncedAgoMs: syncedAt === null ? null : Date.now() - syncedAt,
  });

  return (
    <OfflineContext.Provider
      value={{ ready, snapshot, drafts, saveLocalDraft, syncNow, resolveConflict }}
    >
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline(): OfflineContextValue {
  const value = useContext(OfflineContext);
  if (!value) {
    return {
      ready: false,
      snapshot: { phase: "online", draftCount: 0, conflictCount: 0, label: "Synced" },
      drafts: [],
      saveLocalDraft: async () => null,
      syncNow: async () => undefined,
      resolveConflict: async () => undefined,
    };
  }
  return value;
}
