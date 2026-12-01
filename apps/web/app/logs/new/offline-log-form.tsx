"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useOffline } from "../../../components/offline-provider";
import type { DailyLogDraftPayload } from "../../../lib/offline/types";
import { ConflictPanel } from "../../../components/conflict-panel";

export function OfflineLogForm({
  children,
  draftId,
}: {
  children: ReactNode;
  draftId?: string;
}) {
  const { saveLocalDraft, drafts, resolveConflict, snapshot } = useOffline();
  const [localId, setLocalId] = useState<string | undefined>(draftId);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const conflict = drafts.find((draft) => draft.id === localId && draft.syncState === "conflict");

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function queueSave() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void persist();
    }, 600);
  }

  async function persist() {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const payload = payloadFromForm(data);
    if (!payload.childId || !payload.whatHappened.trim()) return;
    const saved = await saveLocalDraft(localId ? { id: localId, payload } : { payload });
    if (saved) {
      setLocalId(saved.id);
      setSavedLabel(
        snapshot.phase === "offline"
          ? "Saved on this tablet · will sync when you are back online"
          : "Draft saved on this tablet",
      );
    }
  }

  return (
    <div className="flex flex-col gap-[18px]">
      {conflict ? (
        <ConflictPanel
          draft={conflict}
          onKeepMine={() => void resolveConflict(conflict.id, "mine")}
          onKeepTheirs={() => void resolveConflict(conflict.id, "theirs")}
        />
      ) : null}
      {savedLabel ? (
        <p role="status" className="m-0 text-[length:var(--text-small)] font-semibold text-ink-slate">
          {savedLabel}
        </p>
      ) : null}
      <form
        ref={formRef}
        className="flex flex-col gap-[18px]"
        onInput={queueSave}
        onChange={queueSave}
      >
        {children}
      </form>
    </div>
  );
}

function payloadFromForm(formData: FormData): DailyLogDraftPayload {
  return {
    childId: String(formData.get("childId") ?? ""),
    occurredAt: String(formData.get("occurredAt") ?? ""),
    whatHappened: String(formData.get("whatHappened") ?? ""),
    childWords: String(formData.get("childWords") ?? ""),
    staffPresent: String(formData.get("staffPresent") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    standards: formData.getAll("standards").filter((value): value is string => typeof value === "string"),
  };
}
