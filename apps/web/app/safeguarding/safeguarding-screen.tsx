import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { ListRow } from "../../components/list-row";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type SafeguardingListRow = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  type: "safeguarding_concern" | "complaint";
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  summary: string;
  category: string | null;
  about: string | null;
  stage: string | null;
  progress: string | null;
  referredTo: string | null;
  flagCount: number;
};

export type SafeguardingFigures = {
  openConcerns: number;
  openComplaints: number;
  allegations: number;
  flagsWaiting: number;
};

export type AlertablePerson = { id: string; name: string; role: string };

const tabs = [
  { id: "all", label: "All open" },
  { id: "concerns", label: "Concerns" },
  { id: "allegations", label: "Allegations" },
  { id: "complaints", label: "Complaints" },
] as const;

export function SafeguardingScreen({
  summary,
  records,
  figures,
  people,
  tab,
  loadError,
  flash,
}: {
  summary: string;
  records: readonly SafeguardingListRow[];
  figures: SafeguardingFigures;
  people: readonly AlertablePerson[];
  tab: string;
  loadError: string | null;
  flash: string | null;
}) {
  const concerns = records.filter((row) => row.type === "safeguarding_concern");
  const complaints = records.filter((row) => row.type === "complaint");

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title="Safeguarding & complaints"
        description={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/safeguarding/new?type=safeguarding_concern" variant="primary">
              Record concern
            </Button>
            <Button href="/safeguarding/new?type=complaint">Record complaint</Button>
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
              href={`/safeguarding?tab=${item.id}`}
              className={`border-b-2 pb-2.5 text-[length:var(--text-body)] font-semibold no-underline ${
                active ? "border-[var(--ink-accent)] text-ink-night" : "border-transparent text-ink-slate"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <p
        role="note"
        className="m-0 rounded-flat border-l-[3px] border-ink-slate bg-[var(--glass-table-head)] px-3.5 py-2.5 text-[length:var(--text-small)] font-semibold text-ink-slate"
      >
        Restricted area. Every view is logged. Flags alert named people, not a shared inbox.
      </p>

      <KeyFigures
        figures={[
          {
            label: "Open concerns",
            value: String(figures.openConcerns),
            note:
              figures.flagsWaiting > 0
                ? `${figures.flagsWaiting} named-person flag${figures.flagsWaiting === 1 ? "" : "s"}`
                : "None waiting",
            tone: figures.openConcerns > 0 ? "amber" : "green",
          },
          {
            label: "Open complaints",
            value: String(figures.openComplaints),
            note: figures.openComplaints > 0 ? "In progress" : "None open",
            tone: figures.openComplaints > 0 ? "amber" : "green",
          },
          {
            label: "Allegations",
            value: String(figures.allegations),
            note: "In this view",
            tone: "neutral",
          },
          {
            label: "Named people",
            value: String(people.length),
            note: "Who can be flagged",
            tone: "neutral",
          },
        ]}
      />

      <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-[18px] min-w-0">
          {tab !== "complaints" ? (
            <Card title="Concerns and referrals">
              {concerns.length === 0 ? (
                <EmptyState
                  icon={<span aria-hidden="true">+</span>}
                  title="No concerns in this view"
                  action={<Button href="/safeguarding/new?type=safeguarding_concern">Record concern</Button>}
                >
                  Record a concern and alert named people straight away.
                </EmptyState>
              ) : (
                <DataTable
                  label="Safeguarding concerns"
                  rowKey={(row) => row.id}
                  rows={concerns}
                  columns={[
                    {
                      header: "Ref",
                      cell: (row) => (
                        <Link href={`/safeguarding/${row.id}`} className="font-semibold no-underline">
                          {row.ref}
                        </Link>
                      ),
                    },
                    { header: "Opened", cell: (row) => formatWhen(row.occurredAt) },
                    { header: "About", cell: (row) => row.about ?? row.preferredName },
                    { header: "Category", cell: (row) => labelCategory(row.category) },
                    { header: "Referred to", cell: (row) => row.referredTo ?? "—" },
                    {
                      header: "Status",
                      cell: (row) => (
                        <StatusChip tone={progressTone(row.progress)}>{labelProgress(row.progress)}</StatusChip>
                      ),
                    },
                  ]}
                />
              )}
            </Card>
          ) : null}

          {tab === "all" || tab === "complaints" ? (
            <Card title="Complaints and compliments">
              {complaints.length === 0 ? (
                <EmptyState
                  icon={<span aria-hidden="true">+</span>}
                  title="No complaints in this view"
                  action={<Button href="/safeguarding/new?type=complaint">Record complaint</Button>}
                >
                  Log complaints and compliments with a due date where needed.
                </EmptyState>
              ) : (
                <DataTable
                  label="Complaints"
                  rowKey={(row) => row.id}
                  rows={complaints}
                  columns={[
                    {
                      header: "Ref",
                      cell: (row) => (
                        <Link href={`/safeguarding/${row.id}`} className="font-semibold no-underline">
                          {row.ref}
                        </Link>
                      ),
                    },
                    { header: "From", cell: (row) => row.about ?? row.preferredName },
                    { header: "About", cell: (row) => row.summary },
                    { header: "Stage", cell: (row) => labelStage(row.stage) },
                    {
                      header: "Status",
                      cell: (row) => (
                        <StatusChip tone={stageTone(row.stage)}>{labelStage(row.stage)}</StatusChip>
                      ),
                    },
                  ]}
                />
              )}
            </Card>
          ) : null}
        </div>

        <Card title="Who can be flagged" actions={<span className="text-[length:var(--text-small)] text-ink-slate">Named people</span>}>
          {people.length === 0 ? (
            <p className="m-0 text-ink-slate">No shift leads, managers or RI in scope yet.</p>
          ) : (
            <div className="flex flex-col">
              {people.map((person) => (
                <ListRow
                  key={person.id}
                  title={person.name}
                  detail={labelRole(person.role)}
                />
              ))}
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}

function labelCategory(value: string | null): string {
  if (value === "allegation") return "Allegation";
  if (value === "exploitation") return "Exploitation risk";
  if (value === "online") return "Online contact";
  if (value === "other") return "Other";
  if (value === "concern") return "Concern";
  return "—";
}

function labelProgress(value: string | null): string {
  if (value === "investigation") return "Investigation";
  if (value === "strategy") return "Strategy mtg";
  if (value === "closed") return "Closed";
  if (value === "open") return "Open";
  return "Open";
}

function progressTone(value: string | null): StatusTone {
  if (value === "closed") return "green";
  if (value === "investigation" || value === "strategy") return "amber";
  return "amber";
}

function labelStage(value: string | null): string {
  if (value === "investigating") return "Investigating";
  if (value === "resolved") return "Resolved";
  if (value === "received") return "Received";
  return "—";
}

function stageTone(value: string | null): StatusTone {
  if (value === "resolved") return "green";
  return "amber";
}

function labelRole(role: string): string {
  if (role === "registered_manager") return "Registered manager";
  if (role === "responsible_individual") return "Responsible individual";
  if (role === "shift_lead") return "Shift lead";
  return role.replaceAll("_", " ");
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/London",
  }).format(date);
}
