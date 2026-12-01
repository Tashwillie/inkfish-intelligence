import { NavIcon } from "../../../components/nav-icon";
import type { SyncPhase } from "../../../lib/offline/types";

const toneClass: Record<SyncPhase, string> = {
  online: "text-status-green-fg",
  offline: "text-status-amber-fg",
  syncing: "text-status-amber-fg",
};

export function SyncStatusDemo({ phase, label }: { phase: SyncPhase; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold ${toneClass[phase]}`}>
      <NavIcon d="M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0M9.5 16.5a4 4 0 0 1 5 0M12 20h.01" />
      {label}
    </span>
  );
}
