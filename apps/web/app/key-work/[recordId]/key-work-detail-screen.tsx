import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../components/status-chip";
import { signKeyWorkAction } from "../actions";

export type KeyWorkDetailView = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  type: "key_work" | "family_time" | "voice_of_child";
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  body: Record<string, unknown>;
};

export function KeyWorkDetailScreen({
  summary,
  note,
  canSign,
  flash,
  error,
}: {
  summary: string;
  note: KeyWorkDetailView;
  canSign: boolean;
  flash: string | null;
  error: string | null;
}) {
  const whatHappened = typeof note.body.what_happened === "string" ? note.body.what_happened : "";
  const childWords = typeof note.body.child_words === "string" ? note.body.child_words : null;
  const goals = typeof note.body.goals === "string" ? note.body.goals : null;
  const whoWith = typeof note.body.who_with === "string" ? note.body.who_with : null;
  const location = typeof note.body.location === "string" ? note.body.location : null;
  const context = typeof note.body.context === "string" ? note.body.context : null;
  const notes = typeof note.body.notes === "string" ? note.body.notes : null;

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title={`${note.ref} · ${labelType(note.type)}`}
        description={`${note.preferredName} · ${note.homeName} · ${formatWhen(note.occurredAt)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canSign && note.status === "submitted" ? (
              <form action={signKeyWorkAction.bind(null, note.id)}>
                <Button type="submit" variant="primary">
                  Sign
                </Button>
              </form>
            ) : null}
            <Button href={`/exports/records/${note.id}/pdf`} prefetch={false}>
              Download PDF
            </Button>
            <Button href="/key-work">Back to list</Button>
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
          {goals ? <Detail label="Theme" value={goals} /> : null}
          {whoWith ? <Detail label="Who with" value={whoWith} /> : null}
          {location ? <Detail label="Location" value={location} /> : null}
          {context ? <Detail label="Context" value={context} /> : null}
          {whatHappened ? <Detail label="What happened" value={whatHappened} wide /> : null}
          {childWords ? <Detail label="In their own words" value={`“${childWords}”`} wide /> : null}
          {notes ? <Detail label="What happens next" value={notes} wide /> : null}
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

function labelType(type: KeyWorkDetailView["type"]): string {
  if (type === "key_work") return "Key work";
  if (type === "family_time") return "Family time";
  return "Voice of the child";
}

function statusLabel(status: KeyWorkDetailView["status"]): string {
  if (status === "draft") return "Draft";
  if (status === "submitted") return "In review";
  return "Signed";
}

function statusTone(status: KeyWorkDetailView["status"]): StatusTone {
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
