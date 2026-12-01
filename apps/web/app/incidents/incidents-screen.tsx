import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type IncidentListRow = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  type: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  severity: "low" | "medium" | "high" | null;
  reg40: "sent" | "due" | "no";
  review: "signed" | "in_review" | "draft";
  summary: string;
};

export type IncidentFigures = {
  open: number;
  openHigh: number;
  thisMonth: number;
  physicalInterventions: number;
  missingEpisodes: number;
  reg40Sent: number;
};

const tabs = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "physical", label: "Physical interventions" },
  { id: "missing", label: "Missing" },
  { id: "notifiable", label: "Notifiable" },
] as const;

export function IncidentsScreen({
  summary,
  incidents,
  figures,
  tab,
  loadError,
  flash,
}: {
  summary: string;
  incidents: readonly IncidentListRow[];
  figures: IncidentFigures;
  tab: string;
  loadError: string | null;
  flash: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title="Incidents"
        description={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/incidents/new" variant="primary">
              Report incident
            </Button>
            <Button href="/missing/new">Start missing episode</Button>
            <Button href="/incidents/new?type=physical_intervention">Physical intervention</Button>
            <form action="/sign-out" method="post">
              <Button type="submit">Sign out</Button>
            </form>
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
              href={`/incidents?tab=${item.id}`}
              className={`border-b-2 pb-2.5 text-[length:var(--text-body)] font-semibold no-underline ${
                active
                  ? "border-[var(--ink-accent)] text-ink-night"
                  : "border-transparent text-ink-slate"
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
            label: "Open",
            value: String(figures.open),
            note: figures.openHigh > 0 ? `${figures.openHigh} high` : "None high",
            tone: figures.openHigh > 0 ? "amber" : "neutral",
          },
          {
            label: "This month",
            value: String(figures.thisMonth),
            note: "In homes you can see",
            tone: "neutral",
          },
          {
            label: "Physical interventions",
            value: String(figures.physicalInterventions),
            note: "In this list",
            tone: "neutral",
          },
          {
            label: "Reg 40 notifications",
            value: String(figures.reg40Sent),
            note: figures.reg40Sent > 0 ? "Ofsted trail started" : "None sent yet",
            tone: figures.reg40Sent > 0 ? "green" : "neutral",
          },
        ]}
      />

      <Card title="Incident register" actions={<span className="text-[length:var(--text-small)] text-ink-slate">Latest first</span>}>
        {incidents.length === 0 ? (
          <EmptyState
            icon={<span aria-hidden="true">!</span>}
            title="No incidents in this view"
            action={<Button href="/incidents/new">Report incident</Button>}
          >
            Report an incident or physical intervention when something happens.
          </EmptyState>
        ) : (
          <DataTable
            label="Incident register"
            rowKey={(row) => row.id}
            rows={incidents}
            columns={[
              {
                header: "Ref",
                cell: (row) => (
                  <Link href={`/incidents/${row.id}`} className="font-semibold no-underline">
                    {row.ref}
                  </Link>
                ),
              },
              {
                header: "When",
                cell: (row) => formatWhen(row.occurredAt),
              },
              {
                header: "Home",
                cell: (row) => row.homeName,
              },
              {
                header: "Young person",
                cell: (row) => row.preferredName,
              },
              {
                header: "Type",
                cell: (row) => typeLabel(row.type),
              },
              {
                header: "Severity",
                cell: (row) =>
                  row.severity ? (
                    <StatusChip tone={severityTone(row.severity)}>{labelSeverity(row.severity)}</StatusChip>
                  ) : (
                    <span className="text-ink-slate">—</span>
                  ),
              },
              {
                header: "Reg 40",
                cell: (row) => <StatusChip tone={reg40Tone(row.reg40)}>{reg40Label(row.reg40)}</StatusChip>,
              },
              {
                header: "Review",
                cell: (row) => <StatusChip tone={reviewTone(row.review)}>{reviewLabel(row.review)}</StatusChip>,
              },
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

function typeLabel(type: string): string {
  if (type === "physical_intervention") return "Physical intervention";
  if (type === "missing_episode") return "Missing from care";
  return "Incident";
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

function severityTone(value: "low" | "medium" | "high"): StatusTone {
  if (value === "high") return "red";
  if (value === "medium") return "amber";
  return "green";
}

function labelSeverity(value: "low" | "medium" | "high"): string {
  if (value === "high") return "High";
  if (value === "medium") return "Medium";
  return "Low";
}

function reg40Tone(value: "sent" | "due" | "no"): StatusTone {
  if (value === "sent") return "green";
  if (value === "due") return "amber";
  return "neutral";
}

function reg40Label(value: "sent" | "due" | "no"): string {
  if (value === "sent") return "Sent";
  if (value === "due") return "Due";
  return "No";
}

function reviewTone(value: "signed" | "in_review" | "draft"): StatusTone {
  if (value === "signed") return "green";
  if (value === "in_review") return "amber";
  return "neutral";
}

function reviewLabel(value: "signed" | "in_review" | "draft"): string {
  if (value === "signed") return "Signed";
  if (value === "in_review") return "In review";
  return "Draft";
}

function statusTone(value: "draft" | "submitted" | "signed"): StatusTone {
  if (value === "signed") return "green";
  if (value === "submitted") return "amber";
  return "neutral";
}

function statusLabel(value: "draft" | "submitted" | "signed"): string {
  if (value === "signed") return "Closed";
  if (value === "submitted") return "Open";
  return "Draft";
}
