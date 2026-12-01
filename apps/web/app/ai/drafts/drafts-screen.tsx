import { Card } from "../../../components/card";
import { EmptyState } from "../../../components/empty-state";
import { PageHeader } from "../../../components/page-header";
import { StatusChip } from "../../../components/status-chip";

export interface AiDraftItem {
  id: string;
  outputType: string;
  promptVersion: string;
  modelId: string;
  outputText: string;
  citedRecordIds: readonly string[];
  status: string;
}

export function DraftsScreen({
  summary,
  drafts,
  loadError,
}: {
  summary: string;
  drafts: readonly AiDraftItem[];
  loadError: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Quality" title="AI drafts" description={summary} />
      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">{loadError}</p>
      ) : null}
      {drafts.length === 0 ? (
        <Card title="Inbox">
          <EmptyState icon={null} title="No drafts waiting">
            A draft stays here until you approve, edit or reject it. Nothing is written to a record first.
          </EmptyState>
        </Card>
      ) : (
        drafts.map((draft) => (
          <Card key={draft.id} title={draft.outputType}>
            <p className="m-0">{draft.outputText}</p>
            <p className="m-0 flex flex-wrap items-center gap-2 text-ink-slate">
              <StatusChip tone="ai">Draft</StatusChip>
              <span>{draft.promptVersion}</span>
              <span>{draft.modelId}</span>
              <span>
                Sources: {draft.citedRecordIds.length > 0 ? draft.citedRecordIds.join(", ") : "None"}
              </span>
            </p>
          </Card>
        ))
      )}
    </main>
  );
}
