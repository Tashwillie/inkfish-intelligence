import type { ReactNode } from "react";
import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { ListRow } from "../../../components/list-row";
import { Notice } from "../../../components/notice";
import { PageHeader } from "../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../components/status-chip";
import { addNotificationAction, signIncidentAction } from "../actions";

export type IncidentNotificationView = {
  id: string;
  recipient: string;
  method: string;
  sentAt: string;
  acknowledgedAt: string | null;
  notes: string | null;
};

export type IncidentDetailView = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  type: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  severity: "low" | "medium" | "high" | null;
  body: Record<string, unknown>;
  reg40: "sent" | "due" | "no";
  notifications: readonly IncidentNotificationView[];
};

export function IncidentDetailScreen({
  summary,
  incident,
  canReview,
  flash,
  error,
}: {
  summary: string;
  incident: IncidentDetailView;
  canReview: boolean;
  flash: string | null;
  error: string | null;
}) {
  const whatHappened =
    typeof incident.body.what_happened === "string" ? incident.body.what_happened : "";
  const technique = typeof incident.body.technique === "string" ? incident.body.technique : null;
  const duration =
    typeof incident.body.duration_minutes === "number" ? incident.body.duration_minutes : null;
  const injuries = typeof incident.body.injuries === "string" ? incident.body.injuries : null;
  const debrief = typeof incident.body.debrief === "string" ? incident.body.debrief : null;

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Incidents"
        title={`${incident.ref} · ${typeLabel(incident.type)}`}
        description={`${incident.preferredName} · ${incident.homeName} · ${formatWhen(incident.occurredAt)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canReview && incident.status === "submitted" ? (
              <form action={signIncidentAction.bind(null, incident.id)}>
                <Button type="submit" variant="primary">
                  Complete review
                </Button>
              </form>
            ) : null}
            <Button href={`/exports/records/${incident.id}/pdf`} prefetch={false}>
              Download PDF
            </Button>
            <Button href="/incidents">Back to list</Button>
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

      <nav className="flex flex-wrap gap-2" aria-label="Workflow">
        <WorkflowChip done label="1 Reported" />
        <WorkflowChip done={incident.notifications.length > 0} label="2 Notifications" />
        <WorkflowChip
          active={incident.status === "submitted"}
          done={incident.status === "signed"}
          label="3 Manager review"
        />
        <WorkflowChip done={incident.status === "signed"} label="4 Learning and close" />
      </nav>

      <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-[18px]">
          <Card
            title="What happened"
            actions={
              <StatusChip tone={statusTone(incident.status)}>{statusLabel(incident.status)}</StatusChip>
            }
          >
            <div className="grid gap-3 min-[901px]:grid-cols-3">
              <Detail label="Type" value={typeLabel(incident.type)} />
              <Detail
                label="Severity"
                value={
                  incident.severity ? (
                    <StatusChip tone={severityTone(incident.severity)}>
                      {labelSeverity(incident.severity)}
                    </StatusChip>
                  ) : (
                    "—"
                  )
                }
              />
              <Detail
                label="Reg 40"
                value={<StatusChip tone={reg40Tone(incident.reg40)}>{reg40Label(incident.reg40)}</StatusChip>}
              />
              {technique ? <Detail label="Technique" value={technique} /> : null}
              {duration !== null ? <Detail label="Duration" value={`${duration} minutes`} /> : null}
              {injuries ? <Detail label="Injuries" value={injuries} /> : null}
            </div>
            <p className="m-0 whitespace-pre-wrap">{whatHappened}</p>
            {debrief ? (
              <div>
                <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                  Debrief
                </p>
                <p className="m-0 mt-1 whitespace-pre-wrap">{debrief}</p>
              </div>
            ) : null}
          </Card>

          {canReview ? (
            <Card title="Record a notification">
              <p className="m-0 mb-3 text-[length:var(--text-small)] text-ink-slate">
                Reg 40 trail. Named people only for safeguarding alerts — not a shared inbox.
              </p>
              <form action={addNotificationAction} className="grid gap-3 min-[901px]:grid-cols-2">
                <input type="hidden" name="recordId" value={incident.id} />
                <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                  Recipient
                  <select
                    name="recipient"
                    required
                    className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  >
                    <option value="ofsted">Ofsted (Reg 40)</option>
                    <option value="placing_authority">Placing authority</option>
                    <option value="police">Police</option>
                    <option value="parent_carer">Parent or carer</option>
                    <option value="named_person">Named person</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                  Method
                  <select
                    name="method"
                    required
                    className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  >
                    <option value="portal">Portal</option>
                    <option value="email">Email</option>
                    <option value="phone">Phone</option>
                    <option value="in_person">In person</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                  Sent at
                  <input
                    type="datetime-local"
                    name="sentAt"
                    required
                    defaultValue={localDateTimeValue(new Date())}
                    className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                  Named person user id
                  <input
                    name="notifiedUserId"
                    placeholder="Only for named person"
                    className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                  Notes
                  <input
                    name="notes"
                    className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  />
                </label>
                <div className="min-[901px]:col-span-2">
                  <Button type="submit" variant="primary" size="small">
                    Add to trail
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-[18px]">
          <Card title="Notifications" flush>
            {incident.notifications.length === 0 ? (
              <div className="px-[18px] py-4">
                <p className="m-0 text-ink-slate">No notifications recorded yet.</p>
              </div>
            ) : (
              incident.notifications.map((item) => (
                <ListRow
                  key={item.id}
                  title={recipientLabel(item.recipient)}
                  detail={`${formatWhen(item.sentAt)}${item.notes ? ` · ${item.notes}` : ""}`}
                >
                  <StatusChip tone={item.acknowledgedAt ? "green" : "amber"}>
                    {item.acknowledgedAt ? "Done" : "Sent"}
                  </StatusChip>
                </ListRow>
              ))
            )}
          </Card>

          <Card title="Reg 40 notification">
            {incident.reg40 === "sent" ? (
              <Notice tone="green">
                Ofsted has an entry on this trail. Outbound email send is recorded here; delivery comes later.
              </Notice>
            ) : incident.reg40 === "due" ? (
              <Notice tone="amber">
                This record looks notifiable. Record the Ofsted notification on the trail.
              </Notice>
            ) : (
              <Notice tone="neutral">Reg 40 is not marked as required for this record.</Notice>
            )}
          </Card>
        </div>
      </div>
    </main>
  );
}

function WorkflowChip({
  label,
  done,
  active,
}: {
  label: string;
  done?: boolean;
  active?: boolean;
}) {
  const className = done
    ? "border-[var(--status-green-bg)] bg-[var(--status-green-bg)] text-[var(--status-green-fg)]"
    : active
      ? "border-[var(--ink-night)] bg-[var(--ink-night)] text-white"
      : "border-[var(--glass-card-border)] bg-[var(--glass-card)] text-ink-night";
  return (
    <span
      className={`inline-flex min-h-9 items-center rounded-flat border px-3 text-[length:var(--text-small)] font-semibold ${className}`}
    >
      {label}
    </span>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
        {label}
      </p>
      <div className="mt-0.5 font-semibold">{value}</div>
    </div>
  );
}

function typeLabel(type: string): string {
  if (type === "physical_intervention") return "Physical intervention";
  if (type === "missing_episode") return "Missing from care";
  return "Incident";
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

function localDateTimeValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function severityTone(value: "low" | "medium" | "high"): StatusTone {
  if (value === "high") return "red";
  if (value === "medium") return "amber";
  return "green";
}

function labelSeverity(value: "low" | "medium" | "high"): string {
  if (value === "high") return "High";
  if (value === "medium") return "Medium";
  return "Low";
}

function reg40Tone(value: "sent" | "due" | "no"): StatusTone {
  if (value === "sent") return "green";
  if (value === "due") return "amber";
  return "neutral";
}

function reg40Label(value: "sent" | "due" | "no"): string {
  if (value === "sent") return "Sent";
  if (value === "due") return "Due";
  return "No";
}

function statusTone(value: "draft" | "submitted" | "signed"): StatusTone {
  if (value === "signed") return "green";
  if (value === "submitted") return "amber";
  return "neutral";
}

function statusLabel(value: "draft" | "submitted" | "signed"): string {
  if (value === "signed") return "Closed";
  if (value === "submitted") return "In review";
  return "Draft";
}

function recipientLabel(value: string): string {
  if (value === "ofsted") return "Ofsted (Reg 40)";
  if (value === "placing_authority") return "Placing authority";
  if (value === "police") return "Police";
  if (value === "parent_carer") return "Parent or carer";
  if (value === "named_person") return "Named person";
  return "Other";
}
