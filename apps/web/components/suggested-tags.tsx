"use client";

import { useEffect, useState } from "react";
import { suggestStandardCodes } from "./voice-dictate";

// T-034. FR-REC-5 / DECISION-24. Keyword hints only — staff tick the boxes.

export function SuggestedTags({
  sourceId,
  standards,
}: {
  sourceId: string;
  standards: readonly { code: string; title: string }[];
}) {
  const [codes, setCodes] = useState<readonly string[]>([]);

  useEffect(() => {
    function refresh() {
      const field = document.getElementById(sourceId);
      const text =
        field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement ? field.value : "";
      setCodes(suggestStandardCodes(text));
    }
    refresh();
    const field = document.getElementById(sourceId);
    field?.addEventListener("input", refresh);
    return () => field?.removeEventListener("input", refresh);
  }, [sourceId]);

  if (codes.length === 0) return null;

  const labels = codes
    .map((code) => standards.find((item) => item.code === code))
    .filter((item): item is { code: string; title: string } => Boolean(item));

  if (labels.length === 0) return null;

  return (
    <div className="mb-3 rounded-flat border border-[var(--hairline)] bg-white/50 px-3 py-2">
      <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-[var(--ink-orange-text)] uppercase">
        Tags suggested
      </p>
      <p className="m-0 mt-1 text-[length:var(--text-small)] text-ink-slate">
        From your words. Tick the Quality Standards below if they are right.
      </p>
      <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
        {labels.map((item) => (
          <li
            key={item.code}
            className="rounded-flat border border-[var(--glass-button-border)] bg-[var(--glass-button)] px-2 py-1 text-[length:var(--text-small)] font-semibold"
          >
            {item.code} {item.title}
          </li>
        ))}
      </ul>
    </div>
  );
}
