import type { InputHTMLAttributes } from "react";

export function Field({
  label,
  error,
  id,
  ...props
}: { label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const fieldId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const errorId = `${fieldId}-error`;

  return (
    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold" htmlFor={fieldId}>
      {label}
      <input
        {...props}
        id={fieldId}
        {...(error ? { "aria-invalid": true as const, "aria-describedby": errorId } : {})}
        className={`min-h-10 rounded-flat border bg-[var(--glass-input)] px-3 font-[inherit] text-[length:var(--text-body)] font-normal ${error ? "border-2 border-[var(--status-red-fg)]" : "border-[var(--glass-input-border)]"}`}
      />
      {error ? (
        <span id={errorId} className="font-semibold text-[var(--status-red-fg)]">
          {error}
        </span>
      ) : null}
    </label>
  );
}
