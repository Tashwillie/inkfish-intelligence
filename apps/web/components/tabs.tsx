"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

export type TabItem = {
  id: string;
  label: string;
  panel: ReactNode;
};

export function Tabs({ label, tabs }: { label: string; tabs: readonly TabItem[] }) {
  const baseId = useId();
  const first = tabs[0];
  const [selected, setSelected] = useState(first?.id ?? "");
  const current = tabs.find((tab) => tab.id === selected) ?? first;

  if (!current) {
    return null;
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
      return;
    }
    event.preventDefault();
    const index = tabs.findIndex((tab) => tab.id === current?.id);
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = tabs[(index + direction + tabs.length) % tabs.length];
    if (next) {
      setSelected(next.id);
    }
  }

  return (
    <div>
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-6 border-b border-[var(--hairline-strong)]" onKeyDown={onKeyDown}>
        {tabs.map((tab) => {
          const active = tab.id === current.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${baseId}-${tab.id}`}
              aria-selected={active}
              aria-controls={`${baseId}-${tab.id}-panel`}
              tabIndex={active ? 0 : -1}
              className={`-mb-px border-b-2 bg-transparent px-0 py-2.5 font-[inherit] font-semibold ${active ? "border-ink-orange text-ink-deep" : "border-transparent text-ink-slate"}`}
              onClick={() => setSelected(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${baseId}-${current.id}-panel`} aria-labelledby={`${baseId}-${current.id}`} className="pt-3">
        {current.panel}
      </div>
    </div>
  );
}
