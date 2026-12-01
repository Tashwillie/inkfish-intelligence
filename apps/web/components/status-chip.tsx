import type { ReactNode } from "react";

export type StatusTone = "green" | "amber" | "red" | "neutral" | "ai";

const toneClass: Record<StatusTone, string> = {
  green: "bg-status-green-bg text-status-green-fg",
  amber: "bg-status-amber-bg text-status-amber-fg",
  red: "bg-status-red-bg text-status-red-fg",
  neutral: "bg-status-neutral-bg text-status-neutral-fg",
  ai: "border border-dashed border-ink-orange bg-white text-ink-orange-text",
};

export function StatusChip({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-flat px-2 py-0.5 text-[length:var(--text-chip)] font-bold whitespace-nowrap ${toneClass[tone]}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}
