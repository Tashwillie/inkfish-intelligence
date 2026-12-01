import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { ListRow } from "../../components/list-row";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type SupervisionNotes = {
  wellbeing: string;
  practice: string;
  safeguarding: string;
  learning: string;
  actions: string;
};

export type ScheduleRow = {
  staffId: string;
  staffName: string;
  supervisorName: string;
  latestId: string | null;
  lastHeldAt: string | null;
  nextDue: string | null;
  bookedLabel: string;
  status: "in_date" | "overdue" | "not_booked";
  statusLabel: string;
};

export type SupervisionRecordSummary = {
  id: string;
  staffName: string;
  supervisorName: string;
  heldAt: string | null;
  nextDue: string;
  hasNotes: boolean;
};

export type StaffOption = { id: string; name: string };

export type SelectedRecord = {
  id: string;
  staffName: string;
  supervisorName: string;
  heldAt: string | null;
  nextDue: string;
  notes: SupervisionNotes;
};

export function SupervisionScreen({
  summary,
  figures,
  schedule,
  records,
  staffOptions,
  supervisorOptions,
  selected,
  flash,
  error,
  loadError,
  bookAction,
  notesAction,
}: {
  summary: string;
  figures: { inDate: number; overdue: number; dueIn14Days: number; staffCovered: number };
  schedule: readonly ScheduleRow[];
  records: readonly SupervisionRecordSummary[];
  staffOptions: readonly StaffOption[];
  supervisorOptions: readonly StaffOption[];
  selected: SelectedRecord | null;
  flash: string | null;
  error: string | null;
  loadError: string | null;
  bookAction: (formData: FormData) => Promise<void>;
  notesAction: (formData: FormData) => Promise<void>;
}) {
  const staffCount = Math.max(schedule.length, 1);
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="People"
        title="Supervision"
        description={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="#book" variant="primary">
              Book supervision
            </Button>
            <Button href="/staff">Staff list</Button>
          </div>
        }
      />

      {flash ? (
        <p role="status" className="m-0 font-semibold text-[var(--status-green-fg)]">
          {flash}
        </p>
      ) : null}
      {error || loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {error ?? loadError}
        </p>
      ) : null}

      <KeyFigures
        figures={[
          {
            label: "In date",
            value: `${figures.inDate} of ${staffCount}`,
            note: `${figures.staffCovered} with a date on file`,
            tone: figures.inDate < staffCount ? "amber" : "green",
          },
          {
            label: "Overdue",
            value: String(figures.overdue),
            note: figures.overdue > 0 ? "Book or hold the next session" : "None overdue",
            tone: figures.overdue > 0 ? "red" : "green",
          },
          {
            label: "Due in 14 days",
            value: String(figures.dueIn14Days),
            note: "Next due within a fortnight",
            tone: figures.dueIn14Days > 0 ? "amber" : "neutral",
          },
          {
            label: "Records held",
            value: String(records.length),
            note: "Recent held sessions",
            tone: "neutral",
          },
        ]}
      />

      <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-[18px] min-w-0">
          <Card
            title="Schedule"
            actions={
              <span className="text-[length:var(--text-small)] text-ink-slate">
                {schedule.length} people
              </span>
            }
          >
            {schedule.length === 0 ? (
              <EmptyState icon={null} title="No staff yet">
                Add workforce profiles before booking supervision.
              </EmptyState>
            ) : (
              <>
                <div className="hidden min-[901px]:block">
                  <DataTable
                    label="Supervision schedule"
                    rowKey={(row) => row.staffId}
                    rows={schedule}
                    columns={[
                      {
                        header: "Staff",
                        cell: (row) =>
                          row.latestId ? (
                            <Link href={`/supervision?id=${row.latestId}`} className="font-semibold no-underline">
                              {row.staffName}
                            </Link>
                          ) : (
                            row.staffName
                          ),
                      },
                      { header: "Supervisor", cell: (row) => row.supervisorName },
                      {
                        header: "Last",
                        cell: (row) => (row.lastHeldAt ? formatWhen(row.lastHeldAt) : "—"),
                      },
                      {
                        header: "Next due",
                        cell: (row) => (row.nextDue ? formatDate(row.nextDue) : "—"),
                      },
                      { header: "Booked", cell: (row) => row.bookedLabel },
                      {
                        header: "Status",
                        cell: (row) => (
                          <StatusChip tone={statusTone(row.status)}>{row.statusLabel}</StatusChip>
                        ),
                      },
                    ]}
                  />
                </div>
                <div className="flex flex-col min-[901px]:hidden">
                  {schedule.map((row) => (
                    <Link
                      key={row.staffId}
                      href={row.latestId ? `/supervision?id=${row.latestId}` : "/supervision#book"}
                      className="no-underline text-inherit"
                    >
                      <ListRow
                        title={row.staffName}
                        detail={`${row.supervisorName} · next ${row.nextDue ? formatDate(row.nextDue) : "not set"}`}
                      >
                        <StatusChip tone={statusTone(row.status)}>{row.statusLabel}</StatusChip>
                      </ListRow>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </Card>

          <Card title={selected ? `Record · ${selected.staffName}` : "Record"}>
            {selected ? (
              <SupervisionNotesForm selected={selected} action={notesAction} />
            ) : (
              <p className="m-0 text-ink-slate">
                Open a person from the schedule to read or update encrypted notes.
              </p>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-[18px] min-w-0">
          <Card title="Agenda template" flush>
            {(
              [
                ["1 Wellbeing", "How are you"],
                ["2 The children", "Key child, relationships"],
                ["3 Safeguarding", "Concerns, whistleblowing"],
                ["4 Practice", "Records, incidents, reflection"],
                ["5 Development", "Training, diploma"],
                ["6 Actions", "Agreed and dated"],
              ] as const
            ).map(([title, detail]) => (
              <ListRow key={title} title={title} detail={detail} />
            ))}
          </Card>

          <div id="book">
            <Card title="Book supervision">
              <BookForm
                staffOptions={staffOptions}
                supervisorOptions={supervisorOptions}
                action={bookAction}
              />
            </Card>
          </div>

          <Card title="Recent records" flush>
            {records.length === 0 ? (
              <div className="px-[18px] py-4">
                <p className="m-0 text-ink-slate">No held supervision sessions yet.</p>
              </div>
            ) : (
              records.map((row) => (
                <Link key={row.id} href={`/supervision?id=${row.id}`} className="no-underline text-inherit">
                  <ListRow
                    title={row.staffName}
                    detail={`With ${row.supervisorName} · ${row.heldAt ? formatWhen(row.heldAt) : "date not set"}`}
                  >
                    <StatusChip tone={row.hasNotes ? "green" : "neutral"}>
                      {row.hasNotes ? "Notes" : "No notes"}
                    </StatusChip>
                  </ListRow>
                </Link>
              ))
            )}
          </Card>
        </div>
      </div>
    </main>
  );
}

export function SupervisionNotesForm({
  selected,
  action,
}: {
  selected: SelectedRecord;
  action: (formData: FormData) => Promise<void>;
}) {
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="supervisionId" value={selected.id} />
      <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
        Supervisor {selected.supervisorName}. Notes are encrypted at rest (DECISION-7).
      </p>
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
        Held at
        <input
          type="datetime-local"
          name="heldAt"
          defaultValue={toLocalInput(selected.heldAt)}
          className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
        Next due
        <input
          type="date"
          name="nextDue"
          defaultValue={selected.nextDue}
          required
          className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
        />
      </label>
      {(
        [
          ["wellbeing", "Wellbeing and workload", selected.notes.wellbeing],
          ["practice", "Practice with children", selected.notes.practice],
          ["safeguarding", "Safeguarding", selected.notes.safeguarding],
          ["learning", "Learning and development", selected.notes.learning],
          ["actions", "Actions agreed", selected.notes.actions],
        ] as const
      ).map(([name, label, value]) => (
        <label key={name} className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
          {label}
          <textarea
            name={name}
            rows={3}
            defaultValue={value}
            className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
          />
        </label>
      ))}
      <Button type="submit" variant="primary">
        Save notes
      </Button>
    </form>
  );
}

export function BookForm({
  staffOptions,
  supervisorOptions,
  action,
}: {
  staffOptions: readonly StaffOption[];
  supervisorOptions: readonly StaffOption[];
  action: (formData: FormData) => Promise<void>;
}) {
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
        Staff member
        <select
          name="staffId"
          required
          className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
          defaultValue=""
        >
          <option value="" disabled>
            Choose…
          </option>
          {staffOptions.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
        Supervisor
        <select
          name="supervisorId"
          required
          className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
          defaultValue=""
        >
          <option value="" disabled>
            Choose…
          </option>
          {supervisorOptions.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
        Next due / booked for
        <input
          type="date"
          name="nextDue"
          required
          className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
        Held at (optional)
        <input
          type="datetime-local"
          name="heldAt"
          className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
        />
      </label>
      <Button type="submit" variant="primary">
        Save booking
      </Button>
    </form>
  );
}

function statusTone(status: ScheduleRow["status"]): StatusTone {
  if (status === "overdue") return "red";
  if (status === "in_date") return "green";
  return "amber";
}

function formatDate(value: string): string {
  const date = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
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

function toLocalInput(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
