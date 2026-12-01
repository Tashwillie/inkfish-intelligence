import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type MissingListRow = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  riskLevel: "low" | "medium" | "high" | null;
  open: boolean;
  elapsedMinutes: number | null;
  summary: string;
};

const tabs = [
  { id: "open", label: "Open" },
  { id: "closed", label: "Closed" },
  { id: "all", label: "All" },
] as const;

export function MissingScreen({
  summary,
  episodes,
  tab,
  loadError,
  flash,
}: {
  summary: string;
  episodes: readonly MissingListRow[];
  tab: string;
  loadError: string | null;
  flash: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Incidents"
        title="Missing from care"
        description={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/missing/new" variant="primary">
              Start missing episode
            </Button>
            <Button href="/incidents">Incidents</Button>
          </div>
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

      <nav className="flex flex-wrap gap-6 border-b border-[var(--hairline-strong)]" aria-label="Sections">
        {tabs.map((item) => {
          const active = item.id === tab;
          return (
            <Link
              key={item.id}
              href={`/missing?tab=${item.id}`}
              className={`border-b-2 pb-2.5 text-[length:var(--text-body)] font-semibold no-underline ${
                active ? "border-[var(--ink-accent)] text-ink-night" : "border-transparent text-ink-slate"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <Card title="Episodes">
        {episodes.length === 0 ? (
          <EmptyState icon={<span aria-hidden="true">!</span>} title="No episodes in this view" action={<Button href="/missing/new">Start missing episode</Button>}>
            Start the protocol as soon as a young person is missing from care.
          </EmptyState>
        ) : (
          <DataTable
            label="Missing episodes"
            rowKey={(row) => row.id}
            rows={episodes}
            columns={[
              {
                header: "Ref",
                cell: (row) => (
                  <Link href={`/missing/${row.id}`} className="font-semibold no-underline">
                    {row.ref}
                  </Link>
                ),
              },
              { header: "Young person", cell: (row) => row.preferredName },
              { header: "Home", cell: (row) => row.homeName },
              { header: "Left", cell: (row) => formatWhen(row.occurredAt) },
              {
                header: "Risk",
                cell: (row) =>
                  row.riskLevel ? (
                    <StatusChip tone={riskTone(row.riskLevel)}>{labelRisk(row.riskLevel)}</StatusChip>
                  ) : (
                    "—"
                  ),
              },
              {
                header: "Elapsed",
                cell: (row) =>
                  row.open && row.elapsedMinutes !== null ? `${row.elapsedMinutes} min` : "—",
              },
              {
                header: "Status",
                cell: (row) => (
                  <StatusChip tone={row.open ? "amber" : "green"}>{row.open ? "Open" : "Closed"}</StatusChip>
                ),
              },
            ]}
          />
        )}
      </Card>
    </main>
  );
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

function riskTone(value: "low" | "medium" | "high"): StatusTone {
  if (value === "high") return "red";
  if (value === "medium") return "amber";
  return "green";
}

function labelRisk(value: "low" | "medium" | "high"): string {
  if (value === "high") return "High";
  if (value === "medium") return "Medium";
  return "Low";
}
