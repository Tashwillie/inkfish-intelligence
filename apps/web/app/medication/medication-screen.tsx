import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";
import { administerMedicationAction } from "./actions";

export type MedicationListRow = {
  id: string;
  childId: string;
  preferredName: string;
  homeName: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  medicationName: string;
  dose: string;
  outcome: "given" | "refused" | "omitted" | "withheld" | "error" | "prn" | null;
  givenBy: string | null;
  secondChecker: string | null;
  isPrn: boolean;
  scheduledAt: string | null;
  summary: string;
};

export type MarCellView = {
  date: string;
  status: "given" | "due" | "prn" | "error" | "empty";
  count: number;
  recordId: string | null;
};

export type MarRowView = {
  medicationName: string;
  dose: string;
  slotLabel: string;
  isPrn: boolean;
  cells: readonly MarCellView[];
};

export type MedicationFigures = {
  dueNow: number;
  givenToday: number;
  prnUsed7Days: number;
  errors90Days: number;
};

export type MarChart = {
  childId: string;
  preferredName: string;
  weekStart: string;
  rows: readonly MarRowView[];
};

export type PersonOption = { id: string; preferredName: string; homeName: string };

const tabs = [
  { id: "today", label: "Today" },
  { id: "mar", label: "MAR charts" },
] as const;

const outcomes = [
  { id: "given", label: "Given" },
  { id: "refused", label: "Refused" },
  { id: "omitted", label: "Not available" },
  { id: "withheld", label: "Withheld" },
  { id: "prn", label: "PRN" },
  { id: "error", label: "Error" },
] as const;

export function MedicationScreen({
  summary,
  figures,
  due,
  today,
  mar,
  people,
  tab,
  defaultOccurredAt,
  defaultOutcome,
  defaultChildId,
  loadError,
  flash,
  error,
}: {
  summary: string;
  figures: MedicationFigures;
  due: readonly MedicationListRow[];
  today: readonly MedicationListRow[];
  mar: MarChart | null;
  people: readonly PersonOption[];
  tab: string;
  defaultOccurredAt: string;
  defaultOutcome: "given" | "refused" | "omitted" | "withheld" | "error" | "prn";
  defaultChildId: string;
  loadError: string | null;
  flash: string | null;
  error: string | null;
}) {
  const dayLabels = mar ? weekDayLabels(mar.weekStart) : [];

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title="Medication"
        description={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/medication?tab=today#administer" variant="primary">
              Administer
            </Button>
            <Button href="/medication?tab=today&focus=error#administer">Report error</Button>
          </div>
        }
      />

      {flash ? (
        <p role="status" className="m-0 font-semibold text-[var(--status-green-fg)]">
          {flash}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {error}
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
              href={`/medication?tab=${item.id}`}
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
            label: "Due now",
            value: String(figures.dueNow),
            note: figures.dueNow > 0 ? "Awaiting two signatures" : "None waiting",
            tone: figures.dueNow > 0 ? "amber" : "green",
          },
          {
            label: "Given today",
            value: String(figures.givenToday),
            note: "Signed administrations",
            tone: "green",
          },
          {
            label: "PRN used (7 days)",
            value: String(figures.prnUsed7Days),
            note: "Within protocol checks",
            tone: "neutral",
          },
          {
            label: "Errors (90 days)",
            value: String(figures.errors90Days),
            note: figures.errors90Days > 0 ? "Recorded and reviewed" : "None recorded",
            tone: figures.errors90Days > 0 ? "amber" : "neutral",
          },
        ]}
      />

      {tab === "mar" ? (
        <Card
          title={mar ? `MAR chart · ${mar.preferredName}` : "MAR chart"}
          actions={mar ? <span className="text-[length:var(--text-small)] text-ink-slate">Week of {formatWeek(mar.weekStart)}</span> : undefined}
        >
          {!mar || mar.rows.length === 0 ? (
            <EmptyState icon={<span aria-hidden="true">+</span>} title="No MAR rows yet">
              Record administrations to build the week chart. Dose and timing come from the pharmacy label.
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[length:var(--text-body)]" aria-label="Medication administration record">
                <thead>
                  <tr>
                    <th scope="col" className="border-b border-[var(--hairline-strong)] bg-[var(--glass-table-head)] px-3 py-2 text-left text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                      Medicine
                    </th>
                    {dayLabels.map((day) => (
                      <th
                        key={day}
                        scope="col"
                        className="border-b border-[var(--hairline-strong)] bg-[var(--glass-table-head)] px-1.5 py-2 text-center text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase"
                      >
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {mar.rows.map((row) => (
                    <tr key={`${row.medicationName}-${row.slotLabel}`}>
                      <td className="border-b border-[var(--hairline)] px-3 py-2.5 font-semibold whitespace-nowrap">
                        {row.isPrn ? row.medicationName : `${row.medicationName} · ${row.slotLabel}`}
                      </td>
                      {row.cells.map((cell) => (
                        <td key={cell.date} className="border-b border-[var(--hairline)] p-1.5 text-center">
                          <MarCellMark cell={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex flex-wrap gap-3.5 px-[18px] py-2.5 text-[length:var(--text-small)] text-ink-slate">
                <span>Key:</span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="inline-block h-2.5 w-2.5 bg-[var(--status-green-fg)]" aria-hidden="true" />
                  Given
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="inline-block h-2.5 w-2.5 bg-[var(--ink-accent)]" aria-hidden="true" />
                  Due
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="inline-block h-2.5 w-2.5 bg-[var(--status-red-fg)]" aria-hidden="true" />
                  Error
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="inline-block h-2.5 w-2.5 bg-[var(--ink-line)]" aria-hidden="true" />
                  Empty
                </span>
              </div>
            </div>
          )}
        </Card>
      ) : (
        <>
          <Card title="Due now">
            {due.length === 0 ? (
              <EmptyState icon={<span aria-hidden="true">✓</span>} title="Nothing due">
                Scheduled doses waiting for two signatures will show here.
              </EmptyState>
            ) : (
              <DataTable
                label="Doses due"
                rowKey={(row) => row.id}
                rows={due}
                columns={[
                  { header: "Young person", cell: (row) => row.preferredName },
                  { header: "Medicine", cell: (row) => row.medicationName },
                  { header: "Dose", cell: (row) => row.dose },
                  {
                    header: "Scheduled",
                    cell: (row) => formatWhen(row.scheduledAt ?? row.occurredAt),
                  },
                  {
                    header: "Status",
                    cell: (row) => <StatusChip tone="amber">Due</StatusChip>,
                  },
                ]}
              />
            )}
          </Card>

          <Card title="Today">
            {today.length === 0 ? (
              <EmptyState icon={<span aria-hidden="true">+</span>} title="No doses recorded today">
                Confirm each administration with two signatures.
              </EmptyState>
            ) : (
              <DataTable
                label="Today's medication"
                rowKey={(row) => row.id}
                rows={today}
                columns={[
                  { header: "Young person", cell: (row) => row.preferredName },
                  { header: "Medicine", cell: (row) => row.medicationName },
                  { header: "Dose", cell: (row) => row.dose },
                  { header: "When", cell: (row) => formatWhen(row.occurredAt) },
                  {
                    header: "Outcome",
                    cell: (row) =>
                      row.outcome ? (
                        <StatusChip tone={outcomeTone(row.outcome)}>{labelOutcome(row.outcome)}</StatusChip>
                      ) : (
                        "—"
                      ),
                  },
                  {
                    header: "Signatures",
                    cell: (row) =>
                      row.givenBy && row.secondChecker
                        ? `${row.givenBy} · ${row.secondChecker}`
                        : "—",
                  },
                ]}
              />
            )}
          </Card>

          <section id="administer" className="scroll-mt-6">
            <Card title="Administer">
              {people.length === 0 ? (
                <p className="m-0 text-ink-slate">No young people are in scope for medication records.</p>
              ) : (
                <form action={administerMedicationAction} className="flex flex-col gap-4">
                  <input type="hidden" name="tab" value="today" />
                  <div className="grid gap-4 min-[901px]:grid-cols-2">
                    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                      Young person
                      <select
                        name="childId"
                        required
                        defaultValue={defaultChildId}
                        className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                      >
                        {people.map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.preferredName} · {person.homeName}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                      Date and time
                      <input
                        type="datetime-local"
                        name="occurredAt"
                        required
                        defaultValue={defaultOccurredAt}
                        className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                      Medicine
                      <input
                        name="medicationName"
                        required
                        placeholder="As on the pharmacy label"
                        className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                      Dose
                      <input
                        name="dose"
                        required
                        placeholder="As labelled"
                        defaultValue="As labelled"
                        className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                      Outcome
                      <select
                        name="outcome"
                        defaultValue={defaultOutcome}
                        className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                      >
                        {outcomes.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                      Given by
                      <input
                        name="givenBy"
                        required
                        className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                      Second checker
                      <input
                        name="secondChecker"
                        required
                        className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                      Reason (PRN or error)
                      <input
                        name="reason"
                        className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                      Notes
                      <textarea
                        name="notes"
                        rows={3}
                        className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button type="submit" variant="primary">
                      Confirm with 2 signatures
                    </Button>
                    <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
                      Dose and timing come from the pharmacy label. The app never suggests a dose.
                    </p>
                  </div>
                </form>
              )}
            </Card>
          </section>
        </>
      )}
    </main>
  );
}

function MarCellMark({ cell }: { cell: MarCellView }) {
  if (cell.status === "empty") {
    return <span className="mx-auto block h-[22px] bg-[var(--ink-line)]/40" title="Empty" />;
  }
  if (cell.status === "due") {
    return (
      <span className="mx-auto block h-[22px] bg-[var(--ink-accent)] text-center text-[11px] font-bold leading-[22px] text-white">
        Due
      </span>
    );
  }
  if (cell.status === "error") {
    return (
      <span className="mx-auto block h-[22px] bg-[var(--status-red-fg)] text-center text-[11px] font-bold leading-[22px] text-white">
        !
      </span>
    );
  }
  if (cell.status === "prn") {
    return (
      <span className="mx-auto block h-[22px] bg-[var(--status-green-fg)] text-center text-[11px] font-bold leading-[22px] text-white">
        {cell.count > 1 ? cell.count : "1"}
      </span>
    );
  }
  return (
    <span className="mx-auto block h-[22px] bg-[var(--status-green-fg)] text-center text-[11px] font-bold leading-[22px] text-white">
      ✓
    </span>
  );
}

function weekDayLabels(weekStart: string): string[] {
  const start = new Date(weekStart);
  if (Number.isNaN(start.getTime())) return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(day.getUTCDate() + index);
    return new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(day);
  });
}

function formatWeek(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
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

function labelOutcome(value: NonNullable<MedicationListRow["outcome"]>): string {
  if (value === "omitted") return "Not available";
  if (value === "prn") return "PRN";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function outcomeTone(value: NonNullable<MedicationListRow["outcome"]>): StatusTone {
  if (value === "error") return "red";
  if (value === "refused" || value === "omitted" || value === "withheld") return "amber";
  return "green";
}
