import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { ListRow } from "../../../components/list-row";
import { PageHeader } from "../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../components/status-chip";
import {
  acknowledgeFlagAction,
  raiseFlagsAction,
  signSafeguardingAction,
} from "../actions";

export type SafeguardingFlagView = {
  id: string;
  notifiedUserId: string;
  notifiedName: string | null;
  method: string;
  sentAt: string;
  acknowledgedAt: string | null;
  notes: string | null;
};

export type NamedPersonOption = { id: string; name: string; role: string };

export type SafeguardingDetailView = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  type: "safeguarding_concern" | "complaint";
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  category: string | null;
  about: string | null;
  stage: string | null;
  progress: string | null;
  referredTo: string | null;
  body: Record<string, unknown>;
  flags: readonly SafeguardingFlagView[];
};

export function SafeguardingDetailScreen({
  summary,
  record,
  namedPeople,
  canSign,
  sessionUserId,
  flash,
  error,
}: {
  summary: string;
  record: SafeguardingDetailView;
  namedPeople: readonly NamedPersonOption[];
  canSign: boolean;
  sessionUserId: string;
  flash: string | null;
  error: string | null;
}) {
  const whatHappened = typeof record.body.what_happened === "string" ? record.body.what_happened : "";
  const notes = typeof record.body.notes === "string" ? record.body.notes : null;
  const owner = typeof record.body.owner === "string" ? record.body.owner : null;
  const complainant = typeof record.body.complainant === "string" ? record.body.complainant : null;
  const dueAt = typeof record.body.due_at === "string" ? record.body.due_at : null;
  const kind = typeof record.body.kind === "string" ? record.body.kind : null;

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title={`${record.ref} · ${labelType(record.type)}`}
        description={`${record.preferredName} · ${record.homeName} · ${formatWhen(record.occurredAt)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canSign && record.status === "submitted" ? (
              <form action={signSafeguardingAction.bind(null, record.id)}>
                <Button type="submit" variant="primary">
                  Sign
                </Button>
              </form>
            ) : null}
            <Button href={`/exports/records/${record.id}/pdf`} prefetch={false}>
              Download PDF
            </Button>
            <Button href="/safeguarding">Back to list</Button>
          </div>
        }
      />

      <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{summary}</p>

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

      <Card
        title="Record"
        actions={
          <StatusChip tone={statusTone(record.status, record.progress, record.stage)}>
            {statusLabel(record.status, record.progress, record.stage)}
          </StatusChip>
        }
      >
        <div className="grid gap-3 min-[901px]:grid-cols-2">
          {record.category ? <Detail label="Category" value={labelCategory(record.category)} /> : null}
          {record.about ? <Detail label="About" value={record.about} /> : null}
          {record.referredTo ? <Detail label="Referred to" value={record.referredTo} /> : null}
          {owner ? <Detail label="Owner" value={owner} /> : null}
          {complainant ? <Detail label="Raised by" value={complainant} /> : null}
          {kind ? <Detail label="Kind" value={kind === "compliment" ? "Compliment" : "Complaint"} /> : null}
          {record.stage ? <Detail label="Stage" value={labelStage(record.stage)} /> : null}
          {dueAt ? <Detail label="Due" value={formatWhen(dueAt)} /> : null}
          {whatHappened ? <Detail label="What happened" value={whatHappened} wide /> : null}
          {notes ? <Detail label="What happens next" value={notes} wide /> : null}
        </div>
      </Card>

      {record.type === "safeguarding_concern" ? (
        <Card title="Named-person flags">
          {record.flags.length === 0 ? (
            <p className="m-0 text-ink-slate">No named people have been flagged yet.</p>
          ) : (
            <div className="flex flex-col -mx-[18px]">
              {record.flags.map((flag) => (
                <ListRow
                  key={flag.id}
                  title={flag.notifiedName ?? "Named person"}
                  detail={`${formatWhen(flag.sentAt)}${flag.notes ? ` · ${flag.notes}` : ""}`}
                >
                  {flag.acknowledgedAt ? (
                    <StatusChip tone="green">Acknowledged</StatusChip>
                  ) : flag.notifiedUserId === sessionUserId ? (
                    <form action={acknowledgeFlagAction}>
                      <input type="hidden" name="recordId" value={record.id} />
                      <input type="hidden" name="flagId" value={flag.id} />
                      <Button type="submit" variant="primary">
                        Acknowledge
                      </Button>
                    </form>
                  ) : (
                    <StatusChip tone="amber">Waiting</StatusChip>
                  )}
                </ListRow>
              ))}
            </div>
          )}

          {namedPeople.length > 0 && record.status !== "draft" ? (
            <form action={raiseFlagsAction} className="mt-4 flex flex-col gap-3 border-t border-[var(--hairline)] pt-4">
              <input type="hidden" name="recordId" value={record.id} />
              <p className="m-0 text-[length:var(--text-small)] font-bold">Flag more named people</p>
              <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
                <legend className="sr-only">Named people to alert</legend>
                {namedPeople.map((person) => (
                  <label key={person.id} className="flex items-center gap-2 text-[length:var(--text-body)]">
                    <input type="checkbox" name="namedPersonIds" value={person.id} className="size-4" />
                    <span>
                      {person.name}
                      <span className="text-ink-slate"> · {labelRole(person.role)}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Note
                <input
                  name="notes"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <div>
                <Button type="submit" variant="primary">
                  Send flags
                </Button>
              </div>
            </form>
          ) : null}
        </Card>
      ) : null}
    </main>
  );
}

function Detail({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "min-[901px]:col-span-2" : undefined}>
      <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
        {label}
      </p>
      <p className="m-0 mt-1 whitespace-pre-wrap">{value}</p>
    </div>
  );
}

function labelType(type: SafeguardingDetailView["type"]): string {
  return type === "complaint" ? "Complaint" : "Safeguarding";
}

function labelCategory(value: string): string {
  if (value === "allegation") return "Allegation";
  if (value === "exploitation") return "Exploitation risk";
  if (value === "online") return "Online contact";
  if (value === "other") return "Other";
  return "Concern";
}

function labelStage(value: string): string {
  if (value === "investigating") return "Investigating";
  if (value === "resolved") return "Resolved";
  return "Received";
}

function statusLabel(
  status: SafeguardingDetailView["status"],
  progress: string | null,
  stage: string | null,
): string {
  if (status === "draft") return "Draft";
  if (status === "signed") return "Signed";
  if (progress === "investigation") return "Investigation";
  if (progress === "strategy") return "Strategy mtg";
  if (progress === "closed") return "Closed";
  if (stage === "resolved") return "Resolved";
  if (stage === "investigating") return "Investigating";
  return "In review";
}

function statusTone(
  status: SafeguardingDetailView["status"],
  progress: string | null,
  stage: string | null,
): StatusTone {
  if (status === "signed" || progress === "closed" || stage === "resolved") return "green";
  if (status === "submitted") return "amber";
  return "neutral";
}

function labelRole(role: string): string {
  if (role === "registered_manager") return "Registered manager";
  if (role === "responsible_individual") return "Responsible individual";
  if (role === "shift_lead") return "Shift lead";
  return role.replaceAll("_", " ");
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
