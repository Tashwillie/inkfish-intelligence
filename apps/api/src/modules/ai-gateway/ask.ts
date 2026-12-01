// T-078 / T-079. FR-AI-2 / FR-AI-6.
// An answer either cites signed records or claims nothing.

export type CitedAnswer =
  | { state: "draft"; text: string; sources: readonly string[] }
  | { state: "no_sources" };

export function citedAnswer(recordIds: readonly string[]): CitedAnswer {
  const sources = [...new Set(recordIds.map((id) => id.trim()).filter(Boolean))];
  if (sources.length === 0) return { state: "no_sources" };
  const cites = sources.map((id) => `[rec:${id}]`).join(" ");
  return {
    state: "draft",
    text: `Signed records you can see may match this question ${cites}.`,
    sources,
  };
}
