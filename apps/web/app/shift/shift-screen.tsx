import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { ListRow } from "../../components/list-row";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type ShiftTimelineItem = {
  id: string;
  at: string;
  title: string;
  detail: string;
  status: "done" | "next" | "due" | "planned";
  href: string | null;
};

export type ShiftYoungPerson = {
  id: string;
  preferredName: string;
  homeName: string;
  whereLabel: string;
  alerts: string | null;
  quickHref: string;
  quickLabel: string;
};

export type ShiftBoardView = {
  greeting: string;
  homeName: string;
  roleLabel: string;
  figures: {
    openTasks: number;
    logsWritten: number;
    logsExpected: number;
    medsDue: number;
    awaitingSignOff: number;
  };
  timeline: readonly ShiftTimelineItem[];
  youngPeople: readonly ShiftYoungPerson[];
  focus: readonly { title: string; detail: string; href: string }[];
};

export function ShiftScreen({
  summary,
  name,
  board,
  loadError,
}: {
  summary: string;
  name: string;
  board: ShiftBoardView | null;
  loadError: string | null;
}) {
  const firstName = name.trim().split(/\s+/)[0] ?? name;

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="My work"
        title={board ? `${board.greeting}, ${firstName}` : "My shift"}
        description={
          board
            ? `${board.homeName} · ${board.roleLabel}. ${summary}`
            : summary
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/logs/new" variant="primary">
              New log
            </Button>
            <span className="min-[901px]:hidden">
              <Button href="/logs/new#dictate">Hold to dictate a log</Button>
            </span>
            <span className="max-[900px]:hidden">
              <Button href="/incidents/new">Report incident</Button>
            </span>
            <span className="max-[900px]:hidden">
              <Button href="/handover/new">Start handover</Button>
            </span>
          </div>
        }
      />

      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {loadError}
        </p>
      ) : null}

      {board ? (
        <>
          <KeyFigures
            figures={[
              {
                label: "My tasks",
                value: String(board.figures.openTasks),
                note: board.figures.openTasks > 0 ? "Open for you" : "None open",
                tone: board.figures.openTasks > 0 ? "amber" : "green",
              },
              {
                label: "Logs written",
                value: `${board.figures.logsWritten} of ${board.figures.logsExpected}`,
                note: "Expected this shift",
                tone: "neutral",
              },
              {
                label: "Medication drafts",
                value: String(board.figures.medsDue),
                note: board.figures.medsDue > 0 ? "Still to finish" : "None waiting",
                tone: board.figures.medsDue > 0 ? "amber" : "green",
              },
              {
                label: "Awaiting sign-off",
                value: String(board.figures.awaitingSignOff),
                note: "Submitted today",
                tone: board.figures.awaitingSignOff > 0 ? "amber" : "green",
              },
            ]}
          />

          <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-[18px] min-w-0">
              <Card
                title="This shift"
                actions={
                  <span className="text-[length:var(--text-small)] text-ink-slate">
                    {board.timeline.length} item{board.timeline.length === 1 ? "" : "s"}
                  </span>
                }
              >
                {board.timeline.length === 0 ? (
                  <EmptyState
                    icon={<span aria-hidden="true">+</span>}
                    title="Nothing recorded yet today"
                    action={<Button href="/logs/new">New log</Button>}
                  >
                    Start with a daily log or receive the last handover.
                  </EmptyState>
                ) : (
                  <div className="flex flex-col gap-3">
                    {board.timeline.map((item) => (
                      <div key={item.id} className="flex gap-3.5">
                        <span className="w-14 shrink-0 pt-0.5 text-[length:var(--text-small)] font-bold text-ink-slate">
                          {formatTime(item.at)}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`mt-1.5 size-2.5 shrink-0 rotate-45 ${
                            item.status === "done" ? "bg-ink-teal" : "bg-ink-orange"
                          }`}
                        />
                        <div className="min-w-0 flex-1 border-b border-[var(--hairline)] pb-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {item.href ? (
                              <Link href={item.href} className="font-semibold no-underline">
                                {item.title}
                              </Link>
                            ) : (
                              <span className="font-semibold">{item.title}</span>
                            )}
                            <StatusChip tone={timelineTone(item.status)}>{timelineLabel(item.status)}</StatusChip>
                          </div>
                          <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{item.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card title="Young people today">
                {board.youngPeople.length === 0 ? (
                  <p className="m-0 text-ink-slate">No young people are in scope for this shift.</p>
                ) : (
                  <>
                    <div className="hidden min-[901px]:block">
                      <DataTable
                        label="Young people on shift"
                        rowKey={(row) => row.id}
                        rows={board.youngPeople}
                        columns={[
                          {
                            header: "Young person",
                            cell: (row) => (
                              <Link href={`/young-people/${row.id}`} className="font-semibold no-underline">
                                {row.preferredName}
                              </Link>
                            ),
                          },
                          { header: "Where", cell: (row) => row.whereLabel },
                          { header: "Alerts", cell: (row) => row.alerts ?? "—" },
                          {
                            header: "Quick actions",
                            cell: (row) => (
                              <Link href={row.quickHref} className="font-semibold no-underline">
                                {row.quickLabel}
                              </Link>
                            ),
                          },
                        ]}
                      />
                    </div>
                    <div className="flex flex-col min-[901px]:hidden">
                      {board.youngPeople.map((person) => (
                        <ListRow
                          key={person.id}
                          title={person.preferredName}
                          detail={`${person.whereLabel}${person.alerts ? ` · ${person.alerts}` : ""}`}
                        >
                          <Link href={person.quickHref} className="font-semibold no-underline">
                            {person.quickLabel}
                          </Link>
                        </ListRow>
                      ))}
                    </div>
                  </>
                )}
              </Card>
            </div>

            <Card title="Focus">
              <div className="flex flex-col">
                {board.focus.map((item) => (
                  <Link key={item.href} href={item.href} className="no-underline text-inherit">
                    <ListRow title={item.title} detail={item.detail} />
                  </Link>
                ))}
                <Link href="/tasks" className="no-underline text-inherit">
                  <ListRow title="Tasks & alerts" detail={`${board.figures.openTasks} open for you`} />
                </Link>
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </main>
  );
}

function timelineLabel(status: ShiftTimelineItem["status"]): string {
  if (status === "done") return "Done";
  if (status === "next") return "Next";
  if (status === "due") return "Due";
  return "Planned";
}

function timelineTone(status: ShiftTimelineItem["status"]): StatusTone {
  if (status === "done") return "green";
  if (status === "next" || status === "due") return "amber";
  return "neutral";
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London",
  }).format(date);
}
