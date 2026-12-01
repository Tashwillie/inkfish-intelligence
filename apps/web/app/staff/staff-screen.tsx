import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { ListRow } from "../../components/list-row";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type StaffListRow = {
  id: string;
  name: string;
  roleLabel: string;
  homeNames: readonly string[];
  startDate: string;
  leaveDate: string | null;
  status: "in_post" | "leaver";
  dbsLabel: string;
  qualificationSummary: string;
  supervisionLabel: string;
};

export type StaffExpiringItem = {
  kind: "qualification" | "supervision" | "dbs";
  staffId: string;
  staffName: string;
  label: string;
  dueOn: string;
  daysLeft: number;
};

export type HomeOption = { id: string; name: string };

export function StaffScreen({
  summary,
  people,
  figures,
  expiring,
  homes,
  status,
  homeId,
  loadError,
}: {
  summary: string;
  people: readonly StaffListRow[];
  figures: {
    inPost: number;
    leavers: number;
    dbsInDate: number;
    level3OrAbove: number;
    supervisionInDate: number;
  };
  expiring: readonly StaffExpiringItem[];
  homes: readonly HomeOption[];
  status: "in_post" | "leavers" | "all";
  homeId: string | null;
  loadError: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="People"
        title="Staff"
        description={summary}
        actions={
          <form action="/sign-out" method="post">
            <Button type="submit">Sign out</Button>
          </form>
        }
      />

      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {loadError}
        </p>
      ) : null}

      <KeyFigures
        figures={[
          {
            label: "Staff in post",
            value: String(figures.inPost),
            note: figures.leavers > 0 ? `${figures.leavers} leavers on file` : "No leavers listed",
            tone: "neutral",
          },
          {
            label: "DBS in date",
            value: `${figures.dbsInDate} of ${Math.max(figures.inPost, 1)}`,
            note: "Issue date or update service",
            tone: figures.dbsInDate < figures.inPost ? "amber" : "green",
          },
          {
            label: "Level 3 or above",
            value: String(figures.level3OrAbove),
            note: "Achieved on file",
            tone: "neutral",
          },
          {
            label: "Supervision in date",
            value: `${figures.supervisionInDate} of ${Math.max(figures.inPost, 1)}`,
            note: "Next due not passed",
            tone: figures.supervisionInDate < figures.inPost ? "amber" : "green",
          },
        ]}
      />

      <Card title="Filters">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Status
            <select
              name="status"
              defaultValue={status}
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="in_post">In post</option>
              <option value="leavers">Leavers</option>
              <option value="all">All staff</option>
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
          <Button type="submit" variant="primary">
            Apply filters
          </Button>
        </form>
      </Card>

      <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card
          title="Team"
          actions={
            <span className="text-[length:var(--text-small)] text-ink-slate">
              {people.length} shown
            </span>
          }
        >
          {people.length === 0 ? (
            <EmptyState icon={null} title="No staff yet">
              Staff profiles appear here when a workforce record has been created for a home you manage.
            </EmptyState>
          ) : (
            <>
              <div className="hidden min-[901px]:block">
                <DataTable
                  label="Staff list"
                  rowKey={(row) => row.id}
                  rows={people}
                  columns={[
                    {
                      header: "Name",
                      cell: (row) => (
                        <Link href={`/staff/${row.id}`} className="font-semibold no-underline">
                          {row.name}
                        </Link>
                      ),
                    },
                    { header: "Role", cell: (row) => row.roleLabel },
                    { header: "Home", cell: (row) => row.homeNames.join(", ") },
                    { header: "Start", cell: (row) => formatDate(row.startDate) },
                    {
                      header: "DBS",
                      cell: (row) => (
                        <StatusChip tone={dbsTone(row.dbsLabel)}>{row.dbsLabel}</StatusChip>
                      ),
                    },
                    { header: "Qualification", cell: (row) => row.qualificationSummary },
                    {
                      header: "Supervision",
                      cell: (row) => (
                        <StatusChip tone={supervisionTone(row.supervisionLabel)}>
                          {row.supervisionLabel}
                        </StatusChip>
                      ),
                    },
                    {
                      header: "Status",
                      cell: (row) => (row.status === "in_post" ? "In post" : "Leaver"),
                    },
                  ]}
                />
              </div>
              <div className="flex flex-col min-[901px]:hidden">
                {people.map((person) => (
                  <Link key={person.id} href={`/staff/${person.id}`} className="no-underline text-inherit">
                    <ListRow
                      title={person.name}
                      detail={`${person.roleLabel} · ${person.homeNames.join(", ")} · ${person.dbsLabel}`}
                    >
                      <StatusChip tone={supervisionTone(person.supervisionLabel)}>
                        {person.supervisionLabel}
                      </StatusChip>
                    </ListRow>
                  </Link>
                ))}
              </div>
            </>
          )}
        </Card>

        <Card title="Expiring in 30 days" flush>
          {expiring.length === 0 ? (
            <div className="px-[18px] py-4">
              <p className="m-0 text-ink-slate">Nothing due in the next 30 days.</p>
            </div>
          ) : (
            expiring.map((item) => (
              <Link key={`${item.kind}-${item.staffId}-${item.dueOn}`} href={`/staff/${item.staffId}`} className="no-underline text-inherit">
                <ListRow
                  title={`${item.label}, ${item.staffName}`}
                  detail={`${formatDate(item.dueOn)} · ${item.daysLeft} days`}
                >
                  <StatusChip tone="amber">Due</StatusChip>
                </ListRow>
              </Link>
            ))
          )}
        </Card>
      </div>
    </main>
  );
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

function dbsTone(label: string): StatusTone {
  if (label === "Due") return "red";
  if (label === "Update service") return "green";
  return "amber";
}

function supervisionTone(label: string): StatusTone {
  if (label.startsWith("Overdue")) return "red";
  if (label === "In date") return "green";
  return "amber";
}
