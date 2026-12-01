export function ProgressBar({ label, value }: { label: string; value: number }) {
  const safe = Math.min(100, Math.max(0, value));

  return (
    <div className="flex items-center gap-2">
      <div
        className="h-1.5 min-w-[70px] flex-1 bg-ink-steel-100"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={safe}
      >
        <div className="h-1.5 bg-ink-teal" style={{ width: `${safe}%` }} />
      </div>
      <span className="text-[length:var(--text-small)] font-semibold">{safe}%</span>
    </div>
  );
}
