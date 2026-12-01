import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { ListRow } from "../../../components/list-row";
import { PageHeader } from "../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../components/status-chip";

export type StaffProfileView = {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  homeNames: readonly string[];
  startDate: string;
  leaveDate: string | null;
  status: "in_post" | "leaver";
  dbsIssueDate: string | null;
  dbsUpdateService: boolean;
  dbsLabel: string;
  qualifications: readonly {
    id: string;
    type: string;
    status: string;
    dueBy: string | null;
    achievedAt: string | null;
  }[];
  supervisions: readonly {
    id: string;
    supervisorName: string;
    heldAt: string | null;
    nextDue: string;
  }[];
};

export function StaffProfileScreen({
  summary,
  profile,
  loadError,
}: {
  summary: string;
  profile: StaffProfileView | null;
  loadError: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="People"
        title={profile?.name ?? "Staff profile"}
        description={
          profile
            ? `${profile.roleLabel} · ${profile.homeNames.join(", ")} · started ${formatDate(profile.startDate)}`
            : summary
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/staff">Back to staff</Button>
          </div>
        }
      />

      <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{summary}</p>

      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {loadError}
        </p>
      ) : null}

      {profile ? (
        <div className="grid gap-[18px] min-[901px]:grid-cols-2">
          <Card title="Details">
            <dl className="m-0 grid gap-3">
              <Detail label="Email" value={profile.email} />
              <Detail label="Role" value={profile.roleLabel} />
              <Detail label="Homes" value={profile.homeNames.join(", ")} />
              <Detail label="Start date" value={formatDate(profile.startDate)} />
              <Detail
                label="Leave date"
                value={profile.leaveDate ? formatDate(profile.leaveDate) : "Still in post"}
              />
              <Detail
                label="Status"
                value={profile.status === "in_post" ? "In post" : "Leaver"}
              />
            </dl>
          </Card>

          <Card title="DBS">
            <div className="flex flex-col gap-3">
              <StatusChip tone={dbsTone(profile.dbsLabel)}>{profile.dbsLabel}</StatusChip>
              <Detail
                label="Issue date"
                value={profile.dbsIssueDate ? formatDate(profile.dbsIssueDate) : "Not recorded"}
              />
              <Detail
                label="Update service"
                value={profile.dbsUpdateService ? "Subscribed" : "Not subscribed"}
              />
              <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
                Certificate numbers are not stored (DECISION-11).
              </p>
            </div>
          </Card>

          <Card title="Qualifications" flush>
            {profile.qualifications.length === 0 ? (
              <div className="px-[18px] py-4">
                <p className="m-0 text-ink-slate">No qualifications recorded yet.</p>
              </div>
            ) : (
              profile.qualifications.map((item) => (
                <ListRow
                  key={item.id}
                  title={item.type}
                  detail={
                    item.achievedAt
                      ? `Achieved ${formatDate(item.achievedAt)}`
                      : item.dueBy
                        ? `Due ${formatDate(item.dueBy)}`
                        : item.status.replaceAll("_", " ")
                  }
                >
                  <StatusChip tone={qualTone(item.status)}>
                    {item.status.replaceAll("_", " ")}
                  </StatusChip>
                </ListRow>
              ))
            )}
          </Card>

          <Card title="Supervision" flush>
            {profile.supervisions.length === 0 ? (
              <div className="px-[18px] py-4">
                <p className="m-0 text-ink-slate">No supervision dates recorded yet.</p>
              </div>
            ) : (
              profile.supervisions.map((item) => (
                <ListRow
                  key={item.id}
                  title={`With ${item.supervisorName}`}
                  detail={
                    item.heldAt
                      ? `Held ${formatWhen(item.heldAt)} · next ${formatDate(item.nextDue)}`
                      : `Next due ${formatDate(item.nextDue)}`
                  }
                >
                  <StatusChip tone="neutral">Due</StatusChip>
                </ListRow>
              ))
            )}
          </Card>
        </div>
      ) : null}
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
        {label}
      </dt>
      <dd className="m-0 font-semibold">{value}</dd>
    </div>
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

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/London",
  }).format(date);
}

function dbsTone(label: string): StatusTone {
  if (label === "Due") return "red";
  if (label === "Update service") return "green";
  return "amber";
}

function qualTone(status: string): StatusTone {
  if (status === "achieved") return "green";
  if (status === "overdue") return "red";
  if (status === "in_progress") return "amber";
  return "neutral";
}
