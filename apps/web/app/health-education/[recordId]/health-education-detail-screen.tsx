import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../components/status-chip";
import { signHealthEducationAction } from "../actions";

export type HealthEducationDetailView = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  type: "health" | "education";
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  body: Record<string, unknown>;
};

export function HealthEducationDetailScreen({
  summary,
  note,
  canSign,
  flash,
  error,
}: {
  summary: string;
  note: HealthEducationDetailView;
  canSign: boolean;
  flash: string | null;
  error: string | null;
}) {
  const whatHappened = typeof note.body.what_happened === "string" ? note.body.what_happened : "";
  const appointmentType =
    typeof note.body.appointment_type === "string" ? note.body.appointment_type : null;
  const outcome = typeof note.body.outcome === "string" ? note.body.outcome : null;
  const setting = typeof note.body.setting === "string" ? note.body.setting : null;
  const attendance = typeof note.body.attendance === "string" ? note.body.attendance : null;
  const notes = typeof note.body.notes === "string" ? note.body.notes : null;

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title={`${note.ref} · ${note.type === "health" ? "Health" : "Education"}`}
        description={`${note.preferredName} · ${note.homeName} · ${formatWhen(note.occurredAt)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canSign && note.status === "submitted" ? (
              <form action={signHealthEducationAction.bind(null, note.id)}>
                <Button type="submit" variant="primary">
                  Sign
                </Button>
              </form>
            ) : null}
            <Button href={`/exports/records/${note.id}/pdf`} prefetch={false}>
              Download PDF
            </Button>
            <Button href="/health-education">Back to list</Button>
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
        title="Note"
        actions={<StatusChip tone={statusTone(note.status)}>{statusLabel(note.status)}</StatusChip>}
      >
        <div className="grid gap-3 min-[901px]:grid-cols-2">
          {appointmentType ? <Detail label="Appointment type" value={appointmentType} /> : null}
          {setting ? <Detail label="Setting" value={setting} /> : null}
          {attendance ? <Detail label="Attendance" value={attendance.replaceAll("_", " ")} /> : null}
          <Detail label="What happened" value={whatHappened || "—"} wide />
          {outcome ? <Detail label="Outcome" value={outcome} wide /> : null}
          {notes ? <Detail label="Notes" value={notes} wide /> : null}
        </div>
      </Card>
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

function statusLabel(status: HealthEducationDetailView["status"]): string {
  if (status === "draft") return "Draft";
  if (status === "submitted") return "In review";
  return "Signed";
}

function statusTone(status: HealthEducationDetailView["status"]): StatusTone {
  if (status === "signed") return "green";
  if (status === "submitted") return "amber";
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
