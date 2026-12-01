import Link from "next/link";
import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { EmptyState } from "../../../components/empty-state";
import { KeyFigures } from "../../../components/key-figures";
import { ListRow } from "../../../components/list-row";
import { PageHeader } from "../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../components/status-chip";

export type HouseBoardView = {
  homeId: string;
  homeName: string;
  roleLabel: string;
  figures: {
    onShift: number;
    logsWritten: number;
    logsExpected: number;
    awaitingSignOff: number;
    openTasks: number;
    onShiftStaff?: number;
    complianceRed?: number;
    complianceAmber?: number;
    complianceGreen?: number;
    openActions?: number;
  };
  timeline: readonly {
    id: string;
    at: string;
    title: string;
    detail: string;
    status: "done" | "next" | "due" | "planned";
    href: string | null;
  }[];
  youngPeople: readonly {
    id: string;
    preferredName: string;
    whereLabel: string;
    alerts: string | null;
    quickHref: string;
    quickLabel: string;
  }[];
};

export function HouseDashboardScreen({
  summary,
  board,
  loadError,
}: {
  summary: string;
  board: HouseBoardView | null;
  loadError: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Overview"
        title={board?.homeName ?? "House dashboard"}
        description={board ? `${board.roleLabel}. ${summary}` : summary}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/logs/new" variant="primary">
              New log
            </Button>
            <Button href="/logs/new#dictate">Dictate log</Button>
            <Button href="/homes">All homes</Button>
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
                label: "On shift",
                value: String(board.figures.onShiftStaff ?? board.figures.onShift),
                note: "Staff whose shift covers now",
                tone: "neutral",
              },
              {
                label: "Logs today",
                value: `${board.figures.logsWritten} of ${board.figures.logsExpected}`,
                note: board.figures.logsWritten < board.figures.logsExpected ? "Still due" : "Caught up",
                tone: board.figures.logsWritten < board.figures.logsExpected ? "amber" : "green",
              },
              {
                label: "To sign",
                value: String(board.figures.awaitingSignOff),
                note: "Submitted today",
                tone: board.figures.awaitingSignOff > 0 ? "amber" : "green",
              },
              {
                label: "Open tasks",
                value: String(board.figures.openTasks),
                note: board.figures.openTasks > 0 ? "For this home" : "None open",
                tone: board.figures.openTasks > 0 ? "amber" : "green",
              },
              {
                label: "Compliance",
                value: `${board.figures.complianceRed ?? 0} red`,
                note: `${board.figures.complianceAmber ?? 0} amber, ${board.figures.complianceGreen ?? 0} green`,
                tone: (board.figures.complianceRed ?? 0) > 0 ? "red" : (board.figures.complianceAmber ?? 0) > 0 ? "amber" : "green",
              },
              {
                label: "Open actions",
                value: String(board.figures.openActions ?? 0),
                note: "From the nightly check",
                tone: (board.figures.openActions ?? 0) > 0 ? "amber" : "green",
              },
            ]}
          />

          <div className="grid gap-[18px] min-[901px]:grid-cols-2 min-[1280px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Card
              title="Today"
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
                  Start with a daily log for someone in the home.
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

            <Card title="Young people" flush>
              {board.youngPeople.length === 0 ? (
                <div className="px-[18px] py-4">
                  <p className="m-0 text-ink-slate">No young people are recorded in this home.</p>
                </div>
              ) : (
                board.youngPeople.map((person) => (
                  <ListRow
                    key={person.id}
                    title={person.preferredName}
                    detail={`${person.whereLabel}${person.alerts ? ` · ${person.alerts}` : ""}`}
                  >
                    <Link href={person.quickHref} className="font-semibold no-underline">
                      {person.quickLabel}
                    </Link>
                  </ListRow>
                ))
              )}
            </Card>
          </div>
        </>
      ) : null}
    </main>
  );
}

function timelineLabel(status: HouseBoardView["timeline"][number]["status"]): string {
  if (status === "done") return "Done";
  if (status === "next") return "Next";
  if (status === "due") return "Due";
  return "Planned";
}

function timelineTone(status: HouseBoardView["timeline"][number]["status"]): StatusTone {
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
