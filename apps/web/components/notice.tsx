import type { ReactNode } from "react";

type NoticeTone = "green" | "amber" | "red" | "neutral";

const toneClass: Record<NoticeTone, string> = {
  green: "border-status-green-fg bg-status-green-bg text-status-green-fg",
  amber: "border-status-amber-fg bg-status-amber-bg text-status-amber-fg",
  red: "border-status-red-fg bg-status-red-bg text-status-red-fg",
  neutral: "border-status-neutral-fg bg-status-neutral-bg text-status-neutral-fg",
};

export function Notice({
  tone,
  children,
  role,
}: {
  tone: NoticeTone;
  children: ReactNode;
  role?: "alert" | "status";
}) {
  return (
    <div
      role={role ?? (tone === "red" ? "alert" : "status")}
      className={`rounded-flat border-l-[3px] px-3.5 py-2.5 text-[length:var(--text-small)] font-semibold ${toneClass[tone]}`}
    >
      {children}
    </div>
  );
}
