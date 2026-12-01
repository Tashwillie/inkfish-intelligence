"use client";

import { NavIcon } from "./nav-icon";
import { useOffline } from "./offline-provider";
import type { SyncPhase } from "../lib/offline/types";

const toneClass: Record<SyncPhase, string> = {
  online: "text-status-green-fg",
  offline: "text-status-amber-fg",
  syncing: "text-status-amber-fg",
};

export function SyncStatus({ className = "" }: { className?: string }) {
  const { snapshot } = useOffline();
  return (
    <span
      role="status"
      aria-live="polite"
      className={`hidden items-center gap-1.5 font-semibold whitespace-nowrap min-[901px]:flex ${toneClass[snapshot.phase]} ${className}`}
    >
      <NavIcon d="M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0M9.5 16.5a4 4 0 0 1 5 0M12 20h.01" />
      {snapshot.label}
    </span>
  );
}

export function OfflineBanner() {
  const { snapshot } = useOffline();
  if (snapshot.phase === "online" && snapshot.conflictCount === 0) return null;
  const tone =
    snapshot.conflictCount > 0
      ? "border-status-red-fg bg-status-red-bg text-status-red-fg"
      : "border-status-amber-fg bg-status-amber-bg text-status-amber-fg";
  const message =
    snapshot.conflictCount > 0
      ? snapshot.conflictCount === 1
        ? "1 sync conflict needs a decision before the draft can sync."
        : `${snapshot.conflictCount} sync conflicts need a decision before drafts can sync.`
      : snapshot.label;
  return (
    <div role="status" className={`mx-3 mt-3 rounded-flat border-l-[3px] px-3.5 py-2.5 text-[length:var(--text-small)] font-semibold min-[901px]:mx-7 ${tone}`}>
      {message}
    </div>
  );
}
