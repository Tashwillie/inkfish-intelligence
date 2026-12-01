"use client";

import { ConflictPanel } from "../../../components/conflict-panel";
import type { OfflineDraftRecord } from "../../../lib/offline/types";

export function ConflictPanelDemo({ draft }: { draft: OfflineDraftRecord }) {
  return (
    <ConflictPanel draft={draft} onKeepMine={() => undefined} onKeepTheirs={() => undefined} />
  );
}
