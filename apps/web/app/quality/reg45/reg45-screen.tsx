export interface Reg45Draft {
  id: string;
  outputType: string;
  outputText: string;
  citedRecordIds: readonly string[];
}

export function Reg45Screen({
  summary,
  homeId,
  drafts,
  loadError,
  requestAction,
}: {
  summary: string;
  homeId: string;
  drafts: readonly Reg45Draft[];
  loadError: string | null;
  requestAction: (formData: FormData) => void | Promise<void>;
}) {
  const latest = drafts[0];
  return (
    <main className="flex flex-col gap-[18px]">
      <header>
        <h1 className="mb-1">Reg 45 review</h1>
        <p className="m-0 text-ink-slate">{summary}</p>
      </header>
      {loadError ? <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">{loadError}</p> : null}
      <form action={requestAction} className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-[length:var(--text-small)] font-bold">
          Home id
          <input name="homeId" required defaultValue={homeId} className="min-h-10 rounded-flat border px-3 font-normal" />
        </label>
        <button type="submit" className="min-h-10 rounded-flat border border-ink-orange bg-ink-orange px-4 font-bold">
          Draft Reg 45
        </button>
      </form>
      {latest ? (
        <section>
          <h2 className="text-[length:var(--text-h2)]">Latest draft</h2>
          <p className="m-0 whitespace-pre-wrap">{latest.outputText}</p>
          <p className="m-0 text-ink-slate">Sources: {latest.citedRecordIds.join(", ") || "None"}</p>
        </section>
      ) : (
        <p className="m-0 text-ink-slate">No Reg 45 draft yet.</p>
      )}
    </main>
  );
}
