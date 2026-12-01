import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { ListRow } from "../../../components/list-row";
import { PageHeader } from "../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../components/status-chip";
import { signHandoverAction } from "../actions";

export type HandoverDetailView = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  fromShift: string | null;
  toShift: string | null;
  body: Record<string, unknown>;
  checks: {
    medicationCounted: boolean;
    keysHanded: boolean;
    pettyCash: boolean;
    sharpsLocked: boolean;
    doorAlarm: boolean;
    vehicleKeys: boolean;
  };
  assembledNotes: readonly {
    id: string;
    type: string;
    preferredName: string;
    summary: string;
    occurredAt: string;
  }[];
};

export function HandoverDetailScreen({
  summary,
  record,
  canSign,
  flash,
  error,
}: {
  summary: string;
  record: HandoverDetailView;
  canSign: boolean;
  flash: string | null;
  error: string | null;
}) {
  const text = (key: string) => (typeof record.body[key] === "string" ? (record.body[key] as string) : null);

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="My work"
        title={`${record.ref} · Handover`}
        description={`${record.homeName} · ${formatWhen(record.occurredAt)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canSign && record.status === "submitted" ? (
              <form action={signHandoverAction.bind(null, record.id)}>
                <Button type="submit" variant="primary">
                  Sign off shift
                </Button>
              </form>
            ) : null}
            <Button href={`/exports/records/${record.id}/pdf`} prefetch={false}>
              Download PDF
            </Button>
            <Button href="/handover">Back to list</Button>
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

      <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-[18px] min-w-0">
          <Card
            title="Handover summary"
            actions={<StatusChip tone={statusTone(record.status)}>{statusLabel(record.status)}</StatusChip>}
          >
            <p className="m-0 whitespace-pre-wrap">{text("summary")}</p>
            {text("risks") ? (
              <div className="mt-4">
                <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                  Risks
                </p>
                <p className="m-0 mt-1 whitespace-pre-wrap">{text("risks")}</p>
              </div>
            ) : null}
            {text("tasks") ? (
              <div className="mt-4">
                <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                  Outstanding
                </p>
                <p className="m-0 mt-1 whitespace-pre-wrap">{text("tasks")}</p>
              </div>
            ) : null}
          </Card>

          <Card title="From today's signed records">
            {record.assembledNotes.length === 0 ? (
              <p className="m-0 text-ink-slate">
                No signed records for this day yet. AI drafts of handovers come later; this list is assembled from
                signed care only.
              </p>
            ) : (
              <div className="flex flex-col -mx-[18px]">
                {record.assembledNotes.map((note) => (
                  <ListRow
                    key={note.id}
                    title={`${note.preferredName} · ${note.type.replaceAll("_", " ")}`}
                    detail={`${formatWhen(note.occurredAt)} · ${note.summary}`}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>

        <Card title="Handover checks">
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {[
              ["Medication counted and MAR signed", record.checks.medicationCounted],
              ["Keys and fobs handed over", record.checks.keysHanded],
              ["Petty cash counted", record.checks.pettyCash],
              ["Sharps and COSHH cupboard locked", record.checks.sharpsLocked],
              ["Door alarm on where required", record.checks.doorAlarm],
              ["Vehicle keys and fuel logged", record.checks.vehicleKeys],
            ].map(([label, done]) => (
              <li key={String(label)} className="flex items-center gap-2">
                <StatusChip tone={done ? "green" : "neutral"}>{done ? "Done" : "Open"}</StatusChip>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </main>
  );
}

function statusLabel(status: HandoverDetailView["status"]): string {
  if (status === "draft") return "Draft";
  if (status === "submitted") return "Awaiting sign-off";
  return "Signed";
}

function statusTone(status: HandoverDetailView["status"]): StatusTone {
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
