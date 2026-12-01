import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { EmptyState } from "../../components/empty-state";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";
import { signLogAction } from "./actions";

export type LogRow = {
  id: string;
  childId: string;
  preferredName: string;
  homeName: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  standards: readonly string[];
  summary: string;
};

export type DayGroup = {
  childId: string;
  preferredName: string;
  records: readonly {
    id: string;
    type: string;
    occurredAt: string;
    summary: string;
    standards: readonly string[];
  }[];
};

export type HomeOption = { id: string; name: string };

export function DailyLogsScreen({
  summary,
  logs,
  day,
  homes,
  status,
  homeId,
  mine,
  date,
  canSign,
  loadError,
  flash,
}: {
  summary: string;
  logs: readonly LogRow[];
  day: readonly DayGroup[];
  homes: readonly HomeOption[];
  status: string;
  homeId: string | null;
  mine: boolean;
  date: string;
  canSign: boolean;
  loadError: string | null;
  flash: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title="Daily logs"
        description={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/logs/new" variant="primary">
              New log
            </Button>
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

      <Card title="Filters">
        <form method="get" className="flex flex-wrap gap-3 items-end">
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Status
            <select
              name="status"
              defaultValue={status}
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="all">All logs</option>
              <option value="awaiting">Awaiting sign-off</option>
              <option value="draft">Drafts</option>
              <option value="signed">Signed</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Home
            <select
              name="homeId"
              defaultValue={homeId ?? ""}
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="">All homes</option>
              {homes.map((home) => (
                <option key={home.id} value={home.id}>
                  {home.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Date
            <input
              type="date"
              name="date"
              defaultValue={date}
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            />
          </label>
          <label className="flex items-center gap-2 min-h-10 text-[length:var(--text-small)] font-bold">
            <input type="checkbox" name="mine" value="1" defaultChecked={mine} />
            My logs
          </label>
          <Button type="submit" variant="primary">
            Apply filters
          </Button>
        </form>
      </Card>

      {loadError ? (
        <Card title="Log entries">
          <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
            {loadError}
          </p>
        </Card>
      ) : (
        <>
          {date && day.length > 0 ? (
            <Card title="Day view">
              <p className="m-0 mb-3 text-[length:var(--text-small)] text-ink-slate">
                Signed records for {formatDate(date)}, assembled by young person.
              </p>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {day.map((group) => (
                  <li key={group.childId} className="rounded-flat border border-[var(--glass-card-border)] p-3">
                    <p className="m-0 font-bold">{group.preferredName}</p>
                    <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
                      {group.records.map((entry) => (
                        <li key={entry.id}>
                          <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                            {formatTime(entry.occurredAt)} · {entry.type.replaceAll("_", " ")}
                          </p>
                          <p className="m-0 font-semibold">{entry.summary}</p>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card title="Log entries">
            {logs.length === 0 ? (
              <EmptyState icon={null} title="No daily logs yet">
                Start a new log for a young person in a home you can see.
              </EmptyState>
            ) : (
              <ul className="m-0 flex list-none flex-col p-0">
                {logs.map((log) => (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-start gap-3 border-b border-[var(--glass-card-border)] py-3 last:border-b-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                        {formatDateTime(log.occurredAt)} · {log.preferredName}
                      </p>
                      <p className="m-0 mt-1 font-semibold">{log.summary || "No summary yet"}</p>
                      <p className="m-0 mt-1 text-[length:var(--text-small)] text-ink-slate">
                        {log.homeName}
                        {log.standards.length > 0 ? ` · ${log.standards.join(", ")}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusChip tone={statusTone(log.status)}>{statusLabel(log.status)}</StatusChip>
                      {canSign && log.status === "submitted" ? (
                        <form action={signLogAction.bind(null, log.id)}>
                          <Button type="submit" size="small" variant="primary">
                            Sign
                          </Button>
                        </form>
                      ) : null}
                      <Link
                        href={`/young-people/${log.childId}`}
                        className="text-[length:var(--text-small)] font-semibold text-ink-teal no-underline"
                      >
                        Open record
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </main>
  );
}

function statusTone(status: LogRow["status"]): StatusTone {
  if (status === "signed") return "green";
  if (status === "submitted") return "amber";
  return "neutral";
}

function statusLabel(status: LogRow["status"]): string {
  if (status === "signed") return "Signed";
  if (status === "submitted") return "To sign";
  return "Draft";
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}
