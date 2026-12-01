import { Sparkline } from "./sparkline";
import type { StatusTone } from "./status-chip";

export type KeyFigure = {
  label: string;
  value: string;
  note?: string;
  tone?: Exclude<StatusTone, "ai">;
  sparkline?: readonly number[];
  sparklineTone?: "line" | "accent";
};

const noteClass: Record<Exclude<StatusTone, "ai">, string> = {
  green: "text-status-green-fg",
  amber: "text-status-amber-fg",
  red: "text-status-red-fg",
  neutral: "text-ink-slate",
};

export function KeyFigures({ figures }: { figures: readonly KeyFigure[] }) {
  return (
    <div className="surface-card grid grid-cols-2 min-[901px]:grid-cols-4">
      {figures.map((figure) => (
        <div
          key={figure.label}
          className="flex min-w-0 flex-col gap-1 border-[var(--hairline)] px-4 py-3.5 not-last:border-r max-[900px]:nth-[2n]:border-r-0"
        >
          <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
            {figure.label}
          </p>
          <p className="m-0 text-[length:var(--text-figure)] leading-[1.1] font-bold tracking-[-0.02em]">{figure.value}</p>
          {figure.sparkline && figure.sparkline.length > 0 ? (
            figure.sparklineTone ? (
              <Sparkline values={figure.sparkline} tone={figure.sparklineTone} />
            ) : (
              <Sparkline values={figure.sparkline} />
            )
          ) : null}
          {figure.note ? (
            <p className={`m-0 text-[length:var(--text-small)] font-semibold ${noteClass[figure.tone ?? "neutral"]}`}>
              {figure.note}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
