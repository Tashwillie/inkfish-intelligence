import type { ReactNode } from "react";

export function ListRow({ title, detail, children }: { title: string; detail?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-[var(--hairline-row)] px-[18px] py-[11px] last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="m-0 font-bold">{title}</p>
        {detail ? <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{detail}</p> : null}
      </div>
      {children}
    </div>
  );
}
