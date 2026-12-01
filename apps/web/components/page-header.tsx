import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end gap-4">
      <div className="min-w-0 flex-[1_1_380px]">
        <p className="m-0 flex items-center gap-2 text-[length:var(--text-eyebrow)] font-bold tracking-[0.14em] text-ink-orange-text uppercase">
          <span aria-hidden="true" className="h-0.5 w-[18px] bg-ink-orange" />
          {eyebrow}
        </p>
        <h1 className="mt-1 mb-0">{title}</h1>
        {description ? <p className="mt-1.5 text-ink-slate">{description}</p> : null}
      </div>
      {actions}
    </header>
  );
}
