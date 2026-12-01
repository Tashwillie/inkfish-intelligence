import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type HandoverListRow = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  summary: string;
  fromShift: string | null;
  toShift: string | null;
};

export function HandoverScreen({
  summary,
  records,
  figures,
  loadError,
  flash,
}: {
  summary: string;
  records: readonly HandoverListRow[];
  figures: { open: number; signedToday: number };
  loadError: string | null;
  flash: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="My work"
        title="Shift handover"
        description={summary}
        actions={
          <Button href="/handover/new" variant="primary">
            Start handover
          </Button>
        }
      />

      {flash ? (
        <p role="status" className="m-0 font-semibold text-[var(--status-green-fg)]">
          {flash}
        </p>
      ) : null}
      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {loadError}
        </p>
      ) : null}

      <KeyFigures
        figures={[
          {
            label: "Open",
            value: String(figures.open),
            note: figures.open > 0 ? "Awaiting sign-off" : "All signed",
            tone: figures.open > 0 ? "amber" : "green",
          },
          {
            label: "Signed today",
            value: String(figures.signedToday),
            note: "Shift sign-off",
            tone: "neutral",
          },
        ]}
      />

      <Card title="Handovers">
        {records.length === 0 ? (
          <EmptyState
            icon={<span aria-hidden="true">+</span>}
            title="No handovers yet"
            action={<Button href="/handover/new">Start handover</Button>}
          >
            Write the house summary, complete the checks, and ask the shift lead to sign off.
          </EmptyState>
        ) : (
          <DataTable
            label="Handovers"
            rowKey={(row) => row.id}
            rows={records}
            columns={[
              {
                header: "Ref",
                cell: (row) => (
                  <Link href={`/handover/${row.id}`} className="font-semibold no-underline">
                    {row.ref}
                  </Link>
                ),
              },
              { header: "Home", cell: (row) => row.homeName },
              {
                header: "From / to",
                cell: (row) => `${row.fromShift ?? "—"} → ${row.toShift ?? "—"}`,
              },
              { header: "When", cell: (row) => formatWhen(row.occurredAt) },
              {
                header: "Status",
                cell: (row) => <StatusChip tone={statusTone(row.status)}>{statusLabel(row.status)}</StatusChip>,
              },
            ]}
          />
        )}
      </Card>
    </main>
  );
}

function statusLabel(status: HandoverListRow["status"]): string {
  if (status === "draft") return "Draft";
  if (status === "submitted") return "Awaiting sign-off";
  return "Signed";
}

function statusTone(status: HandoverListRow["status"]): StatusTone {
  if (status === "signed") return "green";
  if (status === "submitted") return "amber";
  return "neutral";
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/London",
  }).format(date);
}
