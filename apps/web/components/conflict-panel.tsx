"use client";

import { Button } from "./button";
import { Card } from "./card";
import type { OfflineDraftRecord } from "../lib/offline/types";

export function ConflictPanel({
  draft,
  onKeepMine,
  onKeepTheirs,
}: {
  draft: OfflineDraftRecord;
  onKeepMine: () => void;
  onKeepTheirs: () => void;
}) {
  const theirs = draft.conflictServerPayload;
  if (!theirs) return null;

  return (
    <Card title="Sync conflict · two people edited the same draft">
      <p className="m-0 mb-3 text-[length:var(--text-small)] text-ink-slate">
        Signed records never conflict: they cannot be edited, only added to. Choose which draft to keep.
      </p>
      <div className="grid gap-[18px] min-[901px]:grid-cols-2">
        <section className="rounded-flat border border-[var(--glass-card-border)] p-3">
          <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
            Your version · this tablet
          </p>
          <p className="m-0 mt-2 whitespace-pre-wrap font-semibold">{draft.payload.whatHappened}</p>
          <div className="mt-3">
            <Button type="button" variant="primary" size="small" onClick={onKeepMine}>
              Keep mine
            </Button>
          </div>
        </section>
        <section className="rounded-flat border border-[var(--glass-card-border)] p-3">
          <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
            Their version · already on the server
          </p>
          <p className="m-0 mt-2 whitespace-pre-wrap font-semibold">{theirs.whatHappened}</p>
          <div className="mt-3">
            <Button type="button" size="small" onClick={onKeepTheirs}>
              Keep theirs
            </Button>
          </div>
        </section>
      </div>
    </Card>
  );
}
