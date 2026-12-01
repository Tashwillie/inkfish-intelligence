import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { ListRow } from "../../components/list-row";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type RotaShiftRow = {
  id: string;
  homeName: string;
  staffName: string;
  startsAt: string;
  endsAt: string;
  source: string;
  dayKey: string;
  hours: number;
};

export type LeaveRow = {
  id: string;
  staffId: string;
  staffName: string;
  startsOn: string;
  endsOn: string;
  status: string;
  reason: string | null;
};

export type StaffOption = { id: string; name: string; email: string };
export type HomeOption = { id: string; name: string };

export type ImportReport = {
  accepted: number;
  rejected: number;
  written: boolean;
  rows: readonly { line: number; ok: boolean; message: string }[];
} | null;

export function RotaScreen({
  summary,
  weekStart,
  weekEnd,
  homeId,
  days,
  figures,
  shifts,
  leave,
  staffOptions,
  homeOptions,
  importReport,
  flash,
  error,
  loadError,
  addShiftAction,
  createLeaveAction,
  decideLeaveAction,
  importCsvAction,
}: {
  summary: string;
  weekStart: string;
  weekEnd: string;
  homeId: string | null;
  days: readonly string[];
  figures: {
    shiftsThisWeek: number;
    hoursThisWeek: number;
    leaveOpen: number;
    leaveInWeek: number;
  };
  shifts: readonly RotaShiftRow[];
  leave: readonly LeaveRow[];
  staffOptions: readonly StaffOption[];
  homeOptions: readonly HomeOption[];
  importReport: ImportReport;
  flash: string | null;
  error: string | null;
  loadError: string | null;
  addShiftAction: (formData: FormData) => Promise<void>;
  createLeaveAction: (formData: FormData) => Promise<void>;
  decideLeaveAction: (formData: FormData) => Promise<void>;
  importCsvAction: (formData: FormData) => Promise<void>;
}) {
  const prevWeek = addDays(weekStart, -7);
  const nextWeek = addDays(weekStart, 7);

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="People"
        title="Rota & leave"
        description={`${summary} Week of ${formatDate(weekStart)} to ${formatDate(weekEnd)}.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href={`/rota?weekStart=${prevWeek}${homeId ? `&homeId=${homeId}` : ""}`}>
              Previous week
            </Button>
            <Button href={`/rota?weekStart=${nextWeek}${homeId ? `&homeId=${homeId}` : ""}`}>
              Next week
            </Button>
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

      <Card title="Filters">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="weekStart" value={weekStart} />
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Home
            <select
              name="homeId"
              defaultValue={homeId ?? ""}
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="">All homes</option>
              {homeOptions.map((home) => (
                <option key={home.id} value={home.id}>
                  {home.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="primary">
            Apply
          </Button>
        </form>
      </Card>

      <KeyFigures
        figures={[
          {
            label: "Shifts this week",
            value: String(figures.shiftsThisWeek),
            note: "From the rota",
            tone: "neutral",
          },
          {
            label: "Hours this week",
            value: String(figures.hoursThisWeek),
            note: "Sum of shift lengths",
            tone: "neutral",
          },
          {
            label: "Leave open",
            value: String(figures.leaveOpen),
            note: "Submitted, waiting a decision",
            tone: figures.leaveOpen > 0 ? "amber" : "green",
          },
          {
            label: "Leave in week",
            value: String(figures.leaveInWeek),
            note: "Overlapping this week",
            tone: "neutral",
          },
        ]}
      />

      <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-[18px] min-w-0">
          <Card title="Week grid">
            {shifts.length === 0 ? (
              <EmptyState icon={null} title="No shifts this week">
                Add a shift or import a CSV from your rota tool.
              </EmptyState>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[length:var(--text-body)]">
                  <caption className="sr-only">Shifts by day</caption>
                  <thead>
                    <tr>
                      <th className="border-b border-[var(--hairline-strong)] bg-[var(--glass-table-head)] px-3 py-[9px] text-left text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                        Day
                      </th>
                      <th className="border-b border-[var(--hairline-strong)] bg-[var(--glass-table-head)] px-3 py-[9px] text-left text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                        Shifts
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {days.map((day) => {
                      const dayShifts = shifts.filter((shift) => shift.dayKey === day);
                      return (
                        <tr key={day}>
                          <td className="border-b border-[var(--hairline-row)] px-3 py-2.5 align-top font-semibold whitespace-nowrap">
                            {formatDay(day)}
                          </td>
                          <td className="border-b border-[var(--hairline-row)] px-3 py-2.5">
                            {dayShifts.length === 0 ? (
                              <span className="text-ink-slate">No shifts</span>
                            ) : (
                              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                                {dayShifts.map((shift) => (
                                  <li key={shift.id} className="m-0">
                                    <span className="font-semibold">{shift.staffName}</span>
                                    <span className="text-ink-slate">
                                      {" "}
                                      · {formatTime(shift.startsAt)}–{formatTime(shift.endsAt)} ·{" "}
                                      {shift.homeName} · {shift.hours}h · {shift.source}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="All shifts">
            {shifts.length === 0 ? (
              <p className="m-0 text-ink-slate">Nothing rostered in this week yet.</p>
            ) : (
              <DataTable
                label="Shift list"
                rowKey={(row) => row.id}
                rows={shifts}
                columns={[
                  { header: "Staff", cell: (row) => row.staffName },
                  { header: "Home", cell: (row) => row.homeName },
                  {
                    header: "When",
                    cell: (row) => `${formatWhen(row.startsAt)} – ${formatTime(row.endsAt)}`,
                  },
                  { header: "Hours", cell: (row) => String(row.hours) },
                  { header: "Source", cell: (row) => row.source },
                ]}
              />
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-[18px] min-w-0">
          <Card title="Add shift">
            <form action={addShiftAction} className="flex flex-col gap-3">
              <input type="hidden" name="weekStart" value={weekStart} />
              <StaffHomeFields staffOptions={staffOptions} homeOptions={homeOptions} homeId={homeId} />
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Starts
                <input
                  type="datetime-local"
                  name="startsAt"
                  required
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Ends
                <input
                  type="datetime-local"
                  name="endsAt"
                  required
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <Button type="submit" variant="primary">
                Save shift
              </Button>
            </form>
          </Card>

          <Card title="Leave and absence" flush>
            {leave.length === 0 ? (
              <div className="px-[18px] py-4">
                <p className="m-0 text-ink-slate">No leave overlapping this week.</p>
              </div>
            ) : (
              leave.map((row) => (
                <ListRow
                  key={row.id}
                  title={`${row.staffName} · ${row.reason?.trim() || "Leave"}`}
                  detail={`${formatDate(row.startsOn)} to ${formatDate(row.endsOn)}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip tone={leaveTone(row.status)}>{row.status}</StatusChip>
                    {row.status === "submitted" ? (
                      <>
                        <form action={decideLeaveAction}>
                          <input type="hidden" name="weekStart" value={weekStart} />
                          {homeId ? <input type="hidden" name="homeId" value={homeId} /> : null}
                          <input type="hidden" name="leaveId" value={row.id} />
                          <input type="hidden" name="decision" value="approved" />
                          <Button type="submit" size="small" variant="primary">
                            Approve
                          </Button>
                        </form>
                        <form action={decideLeaveAction}>
                          <input type="hidden" name="weekStart" value={weekStart} />
                          {homeId ? <input type="hidden" name="homeId" value={homeId} /> : null}
                          <input type="hidden" name="leaveId" value={row.id} />
                          <input type="hidden" name="decision" value="rejected" />
                          <Button type="submit" size="small">
                            Reject
                          </Button>
                        </form>
                      </>
                    ) : null}
                  </div>
                </ListRow>
              ))
            )}
          </Card>

          <Card title="Request leave">
            <form action={createLeaveAction} className="flex flex-col gap-3">
              <input type="hidden" name="weekStart" value={weekStart} />
              {homeId ? <input type="hidden" name="homeId" value={homeId} /> : null}
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Staff member
                <select
                  name="staffId"
                  required
                  defaultValue=""
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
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
                From
                <input
                  type="date"
                  name="startsOn"
                  required
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                To
                <input
                  type="date"
                  name="endsOn"
                  required
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Reason
                <input
                  name="reason"
                  maxLength={2000}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <Button type="submit" variant="primary">
                Submit leave
              </Button>
            </form>
          </Card>

          <Card title="Import rota CSV">
            <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
              Header must be <code>email,home,starts_at,ends_at</code>. Nothing is written if any row fails
              (I5).
            </p>
            <form action={importCsvAction} className="mt-3 flex flex-col gap-3">
              <input type="hidden" name="weekStart" value={weekStart} />
              {homeId ? <input type="hidden" name="homeId" value={homeId} /> : null}
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                CSV text
                <textarea
                  name="csv"
                  rows={6}
                  required
                  placeholder={"email,home,starts_at,ends_at\npat.ellison@example.test,Example House,2026-11-24T07:00:00Z,2026-11-24T14:30:00Z"}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-mono text-[length:var(--text-small)] font-normal"
                />
              </label>
              <Button type="submit" variant="primary">
                Validate and import
              </Button>
            </form>
            {importReport ? (
              <div className="mt-3 flex flex-col gap-2">
                <StatusChip tone={importReport.written ? "green" : "amber"}>
                  {importReport.written
                    ? `Imported ${importReport.accepted} shifts`
                    : `${importReport.rejected} row(s) rejected · nothing written`}
                </StatusChip>
                <ul className="m-0 list-none p-0 text-[length:var(--text-small)]">
                  {importReport.rows.map((row) => (
                    <li key={`${row.line}-${row.message}`} className="m-0 py-1">
                      Line {row.line}: {row.ok ? "ok" : "failed"} — {row.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Card>

          <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
            <Link href="/staff" className="font-semibold">
              Staff list
            </Link>{" "}
            · no rota optimisation or payroll in the MVP.
          </p>
        </div>
      </div>
    </main>
  );
}

function StaffHomeFields({
  staffOptions,
  homeOptions,
  homeId,
}: {
  staffOptions: readonly StaffOption[];
  homeOptions: readonly HomeOption[];
  homeId: string | null;
}) {
  return (
    <>
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
        Staff member
        <select
          name="staffId"
          required
          defaultValue=""
          className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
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
        Home
        <select
          name="homeId"
          required
          defaultValue={homeId ?? ""}
          className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
        >
          <option value="" disabled>
            Choose…
          </option>
          {homeOptions.map((home) => (
            <option key={home.id} value={home.id}>
              {home.name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

function leaveTone(status: string): StatusTone {
  if (status === "approved") return "green";
  if (status === "rejected" || status === "cancelled") return "red";
  if (status === "submitted") return "amber";
  return "neutral";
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

function formatDay(value: string): string {
  const date = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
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

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    timeStyle: "short",
    timeZone: "Europe/London",
  }).format(date);
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
