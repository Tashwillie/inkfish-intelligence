import Link from "next/link";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { PageHeader } from "../../components/page-header";
import { StatusChip } from "../../components/status-chip";

export interface GroupHome {
  id: string;
  name: string;
  children: number;
  onShift: number;
  red: number;
  amber: number;
  green: number;
  openActions: number;
}

export function GroupScreen({
  summary,
  homes,
  loadError,
}: {
  summary: string;
  homes: readonly GroupHome[];
  loadError: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Overview" title="Group overview" description={summary} />
      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">{loadError}</p>
      ) : null}
      <Card title="Homes">
        {homes.length === 0 ? (
          <EmptyState icon={null} title="No homes yet">
            Homes appear here once they are set up. Figures come from the latest compliance check.
          </EmptyState>
        ) : (
          <DataTable
            label="Homes"
            rowKey={(row) => row.id}
            rows={homes}
            columns={[
              {
                header: "Home",
                cell: (row) => (
                  <Link href={`/homes/${row.id}`} className="font-semibold no-underline">{row.name}</Link>
                ),
              },
              { header: "Children", cell: (row) => String(row.children) },
              { header: "On shift", cell: (row) => String(row.onShift) },
              {
                header: "Compliance",
                cell: (row) => (
                  <span className="flex flex-wrap gap-1">
                    <StatusChip tone="red">{row.red} red</StatusChip>
                    <StatusChip tone="amber">{row.amber} amber</StatusChip>
                    <StatusChip tone="green">{row.green} green</StatusChip>
                  </span>
                ),
              },
              { header: "Open actions", cell: (row) => String(row.openActions) },
            ]}
          />
        )}
      </Card>
    </main>
  );
}
