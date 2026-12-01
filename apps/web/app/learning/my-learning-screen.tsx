import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type MyLearningItem = {
  courseId: string;
  title: string;
  category: string;
  packageId: string | null;
  scormVersion: string | null;
  attemptId: string | null;
  assignmentId: string | null;
  dueAt: string | null;
  completionStatus: string | null;
  successStatus: string | null;
  score: number | null;
  bookmark: string | null;
  progressPercent: number | null;
  canPlay: boolean;
};

export function MyLearningScreen({
  summary,
  items,
  figures,
  error,
  startAttemptAction,
  showCatalogueLink,
}: {
  summary: string;
  items: readonly MyLearningItem[];
  figures: { inProgress: number; completed: number; available: number };
  error: string | null;
  startAttemptAction: (formData: FormData) => Promise<void>;
  showCatalogueLink: boolean;
}) {
  const continueItem =
    items.find((item) => item.completionStatus === "incomplete" && item.canPlay) ??
    items.find((item) => item.canPlay && !item.attemptId) ??
    null;
  const dueSoon = items.filter(
    (item) =>
      item.dueAt &&
      item.completionStatus !== "completed" &&
      new Date(item.dueAt).getTime() <= Date.now() + 7 * 24 * 60 * 60 * 1000,
  ).length;

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="People"
        title="My learning"
        description={summary}
        actions={
          showCatalogueLink ? (
            <Button href="/learning/courses">Courses catalogue</Button>
          ) : undefined
        }
      />

      {error ? (
        <p className="m-0 rounded-flat border border-status-red-fg/20 bg-status-red-bg px-4 py-3 text-[length:var(--text-small)] font-semibold text-status-red-fg">
          {error}
        </p>
      ) : null}

      <KeyFigures
        figures={[
          {
            label: "In progress",
            value: String(figures.inProgress),
            note: figures.inProgress === 1 ? "1 course" : `${figures.inProgress} courses`,
            tone: figures.inProgress ? "amber" : "neutral",
          },
          {
            label: "Completed",
            value: String(figures.completed),
            note: "Saved on your record",
            tone: "green",
          },
          {
            label: "Due soon",
            value: String(dueSoon),
            note: "Next 7 days or overdue",
            tone: dueSoon ? "amber" : "neutral",
          },
          {
            label: "Ready to start",
            value: String(figures.available),
            note: "Packages available",
          },
        ]}
      />

      {continueItem ? (
        <Card title={continueItem.attemptId ? "Continue learning" : "Start learning"}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="m-0 text-[length:var(--text-h2)] font-bold">{continueItem.title}</p>
              <p className="m-0 mt-1 text-[length:var(--text-small)] text-ink-slate">
                {continueItem.scormVersion ? `SCORM ${continueItem.scormVersion}` : "No package yet"}
                {continueItem.progressPercent !== null ? ` · ${continueItem.progressPercent}%` : ""}
                {continueItem.bookmark ? " · bookmark saved" : ""}
              </p>
            </div>
            <form action={startAttemptAction}>
              <input type="hidden" name="courseId" value={continueItem.courseId} />
              <Button type="submit" variant="primary">
                {continueItem.attemptId ? "Continue" : "Start"}
              </Button>
            </form>
          </div>
        </Card>
      ) : null}

      <Card title="My courses" flush>
        {items.length === 0 ? (
          <div className="px-[18px] py-4">
            <EmptyState icon={null} title="No courses yet">
              When a course with a SCORM package is available for your role, it will show here.
            </EmptyState>
          </div>
        ) : (
          <DataTable
            label="My courses"
            rowKey={(row) => row.courseId}
            rows={items}
            columns={[
              {
                header: "Course",
                cell: (row) => (
                  <div>
                    <p className="m-0 font-bold">{row.title}</p>
                    <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{row.category}</p>
                  </div>
                ),
              },
              {
                header: "Type",
                cell: (row) => (row.scormVersion ? `SCORM ${row.scormVersion}` : "Awaiting package"),
              },
              {
                header: "Progress",
                cell: (row) =>
                  row.progressPercent === null ? "—" : `${row.progressPercent}%`,
              },
              {
                header: "Due",
                cell: (row) => formatDue(row.dueAt, row.completionStatus),
              },
              {
                header: "Status",
                cell: (row) => (
                  <StatusChip tone={statusTone(row.completionStatus, row.dueAt)}>
                    {statusLabel(row.completionStatus, row.canPlay, row.dueAt)}
                  </StatusChip>
                ),
              },
              {
                header: "Actions",
                cell: (row) => {
                  if (!row.canPlay) {
                    return <span className="text-[length:var(--text-small)] text-ink-slate">Not ready</span>;
                  }
                  if (row.attemptId && row.completionStatus === "incomplete") {
                    return (
                      <Link
                        href={`/learning/play/${row.attemptId}`}
                        className="text-[length:var(--text-small)] font-semibold"
                      >
                        Resume
                      </Link>
                    );
                  }
                  return (
                    <form action={startAttemptAction}>
                      <input type="hidden" name="courseId" value={row.courseId} />
                      <Button type="submit" size="small">
                        {row.attemptId ? "Play again" : "Start"}
                      </Button>
                    </form>
                  );
                },
              },
            ]}
          />
        )}
      </Card>
    </main>
  );
}

function statusTone(status: string | null, dueAt: string | null): StatusTone {
  if (status === "completed") return "green";
  if (dueAt && status !== "completed" && new Date(dueAt).getTime() < Date.now()) return "red";
  if (status === "incomplete") return "amber";
  return "neutral";
}

function statusLabel(status: string | null, canPlay: boolean, dueAt: string | null): string {
  if (status === "completed") return "Done";
  if (dueAt && status !== "completed" && new Date(dueAt).getTime() < Date.now()) return "Overdue";
  if (status === "incomplete") return "In progress";
  if (!canPlay) return "No package";
  return "Not started";
}

function formatDue(dueAt: string | null, completionStatus: string | null): string {
  if (completionStatus === "completed") return "Done";
  if (!dueAt) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(dueAt));
}
