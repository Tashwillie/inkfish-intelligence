import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type CareNoteListRow = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  type: "health" | "education";
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  summary: string;
  detail: string | null;
};

export type CareNoteFigures = {
  open: number;
  thisMonth: number;
  health: number;
  education: number;
};

const tabs = [
  { id: "all", label: "Overview" },
  { id: "health", label: "Health" },
  { id: "education", label: "Education" },
  { id: "open", label: "Open" },
] as const;

export function HealthEducationScreen({
  summary,
  records,
  figures,
  tab,
  loadError,
  flash,
}: {
  summary: string;
  records: readonly CareNoteListRow[];
  figures: CareNoteFigures;
  tab: string;
  loadError: string | null;
  flash: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title="Health & education"
        description={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/health-education/new?type=health" variant="primary">
              Add appointment
            </Button>
            <Button href="/health-education/new?type=education">Record attendance</Button>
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
              href={`/health-education?tab=${item.id}`}
              className={`border-b-2 pb-2.5 text-[length:var(--text-body)] font-semibold no-underline ${
                active ? "border-[var(--ink-accent)] text-ink-night" : "border-transparent text-ink-slate"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <KeyFigures
        figures={[
          {
            label: "Open notes",
            value: String(figures.open),
            note: figures.open > 0 ? "Awaiting sign-off" : "All signed",
            tone: figures.open > 0 ? "amber" : "green",
          },
          {
            label: "This month",
            value: String(figures.thisMonth),
            note: "Health and education",
            tone: "neutral",
          },
          {
            label: "Health",
            value: String(figures.health),
            note: "Appointments and assessments",
            tone: "neutral",
          },
          {
            label: "Education",
            value: String(figures.education),
            note: "Attendance and school notes",
            tone: "neutral",
          },
        ]}
      />

      <Card title="Notes">
        {records.length === 0 ? (
          <EmptyState
            icon={<span aria-hidden="true">+</span>}
            title="No notes in this view"
            action={<Button href="/health-education/new">Add note</Button>}
          >
            Record health appointments and education notes for young people in your homes.
          </EmptyState>
        ) : (
          <DataTable
            label="Health and education notes"
            rowKey={(row) => row.id}
            rows={records}
            columns={[
              {
                header: "Ref",
                cell: (row) => (
                  <Link href={`/health-education/${row.id}`} className="font-semibold no-underline">
                    {row.ref}
                  </Link>
                ),
              },
              { header: "Young person", cell: (row) => row.preferredName },
              { header: "Type", cell: (row) => labelType(row.type) },
              { header: "Detail", cell: (row) => row.detail ?? "—" },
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

function labelType(type: CareNoteListRow["type"]): string {
  return type === "health" ? "Health" : "Education";
}

function statusLabel(status: CareNoteListRow["status"]): string {
  if (status === "draft") return "Draft";
  if (status === "submitted") return "In review";
  return "Signed";
}

function statusTone(status: CareNoteListRow["status"]): StatusTone {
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
