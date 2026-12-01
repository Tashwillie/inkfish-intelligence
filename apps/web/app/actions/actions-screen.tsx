import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { PageHeader } from "../../components/page-header";
import { StatusChip } from "../../components/status-chip";

export interface ActionItem {
  id: string;
  status: "open" | "closed";
  dueOn: string;
  source: string;
  ruleCode: string | null;
  regulationReference: string | null;
  explanation: string | null;
}

export function ActionsScreen({
  summary,
  items,
  loadError,
}: {
  summary: string;
  items: readonly ActionItem[];
  loadError: string | null;
}) {
  const open = items.filter((item) => item.status === "open");
  const closed = items.filter((item) => item.status === "closed");
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Quality" title="Actions" description={summary} />
      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {loadError}
        </p>
      ) : null}
      <ActionTable title="Open" items={open} empty="Nothing is open. Red and amber checks create an action." />
      <ActionTable title="Closed" items={closed} empty="No actions have been closed yet." />
    </main>
  );
}

function ActionTable({ title, items, empty }: { title: string; items: readonly ActionItem[]; empty: string }) {
  return (
    <Card title={title}>
      {items.length === 0 ? (
        <EmptyState icon={null} title={title}>
          {empty}
        </EmptyState>
      ) : (
        <DataTable
          label={`${title} actions`}
          rowKey={(row) => row.id}
          rows={items}
          columns={[
            {
              header: "Status",
              cell: (row) => (
                <StatusChip tone={row.status === "open" ? "amber" : "green"}>
                  {row.status === "open" ? "Open" : "Closed"}
                </StatusChip>
              ),
            },
            { header: "Due", cell: (row) => row.dueOn },
            { header: "Rule", cell: (row) => row.ruleCode ?? row.source },
            { header: "Regulation", cell: (row) => row.regulationReference ?? "—" },
            { header: "Why", cell: (row) => row.explanation ?? "—" },
          ]}
        />
      )}
    </Card>
  );
}
