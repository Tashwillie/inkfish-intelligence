import type { SelectHTMLAttributes } from "react";
import { IconChevron } from "./icons";

type Option = { value: string; label: string };

export function Filter({
  label,
  options,
  id,
  ...props
}: { label: string; options: readonly Option[] } & SelectHTMLAttributes<HTMLSelectElement>) {
  const fieldId = id ?? `filter-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold" htmlFor={fieldId}>
      {label}
      <span className="relative inline-flex">
        <select
          {...props}
          id={fieldId}
          className="min-h-9 w-full appearance-none rounded-flat border border-[var(--glass-button-border)] bg-[var(--glass-button)] py-0 pr-8 pl-3 font-[inherit] text-[length:var(--text-body)] font-semibold backdrop-blur-[12px]"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-slate">
          <IconChevron />
        </span>
      </span>
    </label>
  );
}
