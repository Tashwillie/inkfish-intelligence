import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-[230px] flex-col items-center justify-center gap-2.5 px-2.5 text-center">
      <span className="text-ink-mist">{icon}</span>
      <p className="m-0 text-[length:var(--text-h2)] font-bold">{title}</p>
      <p className="m-0 max-w-[320px] text-[length:var(--text-small)] text-ink-slate">{children}</p>
      {action}
    </div>
  );
}
