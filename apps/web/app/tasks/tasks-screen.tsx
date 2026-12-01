import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { ListRow } from "../../components/list-row";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";
import { completeTaskAction } from "./actions";

export type TaskRow = {
  id: string;
  title: string;
  source: string;
  preferredName: string | null;
  priority: "high" | "medium" | "low";
  status: "open" | "in_progress" | "done" | "cancelled";
  dueAt: string | null;
};

export type AlertRow = {
  id: string;
  title: string;
  detail: string;
  tone: "high" | "amber" | "info" | "green";
  at: string;
  href: string | null;
};

const tabs = [
  { id: "mine", label: "My tasks" },
  { id: "alerts", label: "Alerts" },
  { id: "team", label: "Team tasks" },
  { id: "completed", label: "Completed" },
] as const;

export function TasksScreen({
  summary,
  tasks,
  alerts,
  figures,
  tab,
  loadError,
  flash,
  error,
}: {
  summary: string;
  tasks: readonly TaskRow[];
  alerts: readonly AlertRow[];
  figures: { open: number; overdue: number; high: number; alerts: number };
  tab: string;
  loadError: string | null;
  flash: string | null;
  error: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="My work"
        title="Tasks & alerts"
        description={summary}
        actions={
          <Button href="/tasks/new" variant="primary">
            New task
          </Button>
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
              href={`/tasks?tab=${item.id}`}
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
            label: "Open",
            value: String(figures.open),
            note: figures.overdue > 0 ? `${figures.overdue} overdue` : "On track",
            tone: figures.overdue > 0 ? "amber" : "green",
          },
          {
            label: "High priority",
            value: String(figures.high),
            note: "In this view",
            tone: figures.high > 0 ? "amber" : "neutral",
          },
          {
            label: "Alerts",
            value: String(figures.alerts),
            note: "Named people and sign-off",
            tone: figures.alerts > 0 ? "amber" : "green",
          },
        ]}
      />

      <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {tab === "alerts" ? (
          <Card title="Alerts">
            {alerts.length === 0 ? (
              <p className="m-0 text-ink-slate">No alerts for you right now.</p>
            ) : (
              <div className="flex flex-col -mx-[18px]">
                {alerts.map((alert) =>
                  alert.href ? (
                    <Link key={alert.id} href={alert.href} className="no-underline text-inherit">
                      <ListRow title={alert.title} detail={`${alert.detail} · ${formatWhen(alert.at)}`}>
                        <StatusChip tone={alertTone(alert.tone)}>{alertLabel(alert.tone)}</StatusChip>
                      </ListRow>
                    </Link>
                  ) : (
                    <ListRow key={alert.id} title={alert.title} detail={`${alert.detail} · ${formatWhen(alert.at)}`}>
                      <StatusChip tone={alertTone(alert.tone)}>{alertLabel(alert.tone)}</StatusChip>
                    </ListRow>
                  ),
                )}
              </div>
            )}
          </Card>
        ) : (
          <Card title={tab === "completed" ? "Completed" : tab === "team" ? "Team tasks" : "My tasks"}>
            {tasks.length === 0 ? (
              <EmptyState
                icon={<span aria-hidden="true">+</span>}
                title="No tasks in this view"
                action={<Button href="/tasks/new">New task</Button>}
              >
                Create a task or wait for alerts from named-person flags and sign-off.
              </EmptyState>
            ) : (
              <DataTable
                label="Tasks"
                rowKey={(row) => row.id}
                rows={tasks}
                columns={[
                  { header: "Task", cell: (row) => row.title },
                  { header: "Source", cell: (row) => row.source },
                  { header: "Young person", cell: (row) => row.preferredName ?? "—" },
                  {
                    header: "Priority",
                    cell: (row) => (
                      <StatusChip tone={priorityTone(row.priority)}>{labelPriority(row.priority)}</StatusChip>
                    ),
                  },
                  { header: "Due", cell: (row) => (row.dueAt ? formatWhen(row.dueAt) : "—") },
                  {
                    header: "Status",
                    cell: (row) =>
                      row.status === "done" ? (
                        <StatusChip tone="green">Done</StatusChip>
                      ) : (
                        <form action={completeTaskAction}>
                          <input type="hidden" name="taskId" value={row.id} />
                          <Button type="submit" size="small">
                            Complete
                          </Button>
                        </form>
                      ),
                  },
                ]}
              />
            )}
          </Card>
        )}

        {tab !== "alerts" ? (
          <Card title="Alerts" actions={<span className="text-[length:var(--text-small)] text-ink-slate">Today</span>}>
            {alerts.length === 0 ? (
              <p className="m-0 text-ink-slate">No alerts waiting.</p>
            ) : (
              <div className="flex flex-col -mx-[18px]">
                {alerts.slice(0, 6).map((alert) => (
                  <ListRow key={alert.id} title={alert.title} detail={alert.detail}>
                    <StatusChip tone={alertTone(alert.tone)}>{alertLabel(alert.tone)}</StatusChip>
                  </ListRow>
                ))}
              </div>
            )}
          </Card>
        ) : null}
      </div>
    </main>
  );
}

function labelPriority(value: TaskRow["priority"]): string {
  if (value === "high") return "High";
  if (value === "low") return "Low";
  return "Medium";
}

function priorityTone(value: TaskRow["priority"]): StatusTone {
  if (value === "high") return "red";
  if (value === "low") return "neutral";
  return "amber";
}

function alertLabel(tone: AlertRow["tone"]): string {
  if (tone === "high") return "High";
  if (tone === "amber") return "Amber";
  if (tone === "green") return "Info";
  return "Info";
}

function alertTone(tone: AlertRow["tone"]): StatusTone {
  if (tone === "high") return "red";
  if (tone === "amber") return "amber";
  if (tone === "green") return "green";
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
