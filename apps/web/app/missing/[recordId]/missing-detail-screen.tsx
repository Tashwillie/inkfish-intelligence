import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { Notice } from "../../../components/notice";
import { PageHeader } from "../../../components/page-header";
import { StatusChip } from "../../../components/status-chip";
import {
  addUpdateAction,
  completeStepAction,
  markReturnedAction,
  savePolicePackAction,
  signMissingAction,
} from "../actions";

export type ProtocolStepView = {
  id: string;
  title: string;
  timing: string;
  done: boolean;
};

export type MissingDetailView = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  reportedAt: string;
  returnedAt: string | null;
  riskLevel: "low" | "medium" | "high" | null;
  open: boolean;
  elapsedMinutes: number | null;
  protocol: readonly ProtocolStepView[];
  liveLog: readonly { at: string; text: string }[];
  policePack: {
    description: string;
    lastSeenWearing: string;
    likelyPlaces: string;
    phone: string;
    riskFactors: string;
  };
  returnInterview: {
    dueAt: string | null;
    completedAt: string | null;
    by: string | null;
  };
};

export function MissingDetailScreen({
  summary,
  episode,
  canSign,
  flash,
  error,
}: {
  summary: string;
  episode: MissingDetailView;
  canSign: boolean;
  flash: string | null;
  error: string | null;
}) {
  const nextStep = episode.protocol.find((step) => !step.done);

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Incidents"
        title={`Missing from care · ${episode.open ? "live episode" : "closed episode"}`}
        description={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            {episode.open ? (
              <form action={markReturnedAction}>
                <input type="hidden" name="recordId" value={episode.id} />
                <Button type="submit" variant="primary">
                  Child has returned
                </Button>
              </form>
            ) : null}
            {canSign && !episode.open && episode.status !== "signed" ? (
              <form action={signMissingAction.bind(null, episode.id)}>
                <Button type="submit">Sign and close</Button>
              </form>
            ) : null}
            <Button href={`/exports/records/${episode.id}/pdf`} prefetch={false}>
              Download PDF
            </Button>
            <Button href="/missing">All episodes</Button>
          </div>
        }
      />

      <Notice tone={episode.open ? "amber" : "green"}>
        {episode.preferredName} · {episode.homeName} · left {formatWhen(episode.reportedAt)}
        {episode.open && episode.elapsedMinutes !== null
          ? ` · ${episode.elapsedMinutes} minutes elapsed`
          : episode.returnedAt
            ? ` · returned ${formatWhen(episode.returnedAt)}`
            : ""}
        {episode.riskLevel ? ` · risk rating ${labelRisk(episode.riskLevel)}` : ""}
      </Notice>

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
        <div className="flex min-w-0 flex-col gap-[18px]">
          <Card
            title="Protocol"
            actions={<span className="text-[length:var(--text-small)] text-ink-slate">Agreed with police and the placing authority</span>}
          >
            <ol className="m-0 flex list-none flex-col gap-3 p-0">
              {episode.protocol.map((step, index) => (
                <li
                  key={step.id}
                  className="flex flex-wrap items-start gap-3 border-b border-[var(--hairline-row)] pb-3 last:border-b-0 last:pb-0"
                >
                  <span className="mt-0.5 w-6 font-bold text-ink-slate">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="m-0 font-semibold">{step.title}</p>
                    <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{step.timing}</p>
                  </div>
                  <StatusChip tone={step.done ? "green" : nextStep?.id === step.id ? "amber" : "neutral"}>
                    {step.done ? "Done" : nextStep?.id === step.id ? "Next" : "Waiting"}
                  </StatusChip>
                  {episode.open && !step.done ? (
                    <form action={completeStepAction}>
                      <input type="hidden" name="recordId" value={episode.id} />
                      <input type="hidden" name="stepId" value={step.id} />
                      <Button type="submit" size="small">
                        Mark done
                      </Button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ol>
          </Card>

          <Card title="Live log">
            {episode.liveLog.length === 0 ? (
              <p className="m-0 text-ink-slate">No updates yet.</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {episode.liveLog.map((entry) => (
                  <li key={`${entry.at}-${entry.text}`} className="flex gap-3">
                    <span className="w-16 shrink-0 text-[length:var(--text-small)] font-bold text-ink-slate">
                      {formatTime(entry.at)}
                    </span>
                    <p className="m-0 flex-1 font-semibold">{entry.text}</p>
                  </li>
                ))}
              </ul>
            )}
            {episode.open ? (
              <form action={addUpdateAction} className="mt-4 flex flex-col gap-2">
                <input type="hidden" name="recordId" value={episode.id} />
                <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                  Add update
                  <textarea
                    name="text"
                    required
                    rows={2}
                    className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                  />
                </label>
                <Button type="submit" size="small">
                  Add update
                </Button>
              </form>
            ) : null}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-[18px]">
          <Card title="Share with police">
            <form action={savePolicePackAction} className="flex flex-col gap-3">
              <input type="hidden" name="recordId" value={episode.id} />
              <Field label="Description" name="description" defaultValue={episode.policePack.description} />
              <Field
                label="Last seen wearing"
                name="lastSeenWearing"
                defaultValue={episode.policePack.lastSeenWearing}
              />
              <Field label="Likely places" name="likelyPlaces" defaultValue={episode.policePack.likelyPlaces} />
              <Field label="Phone" name="phone" defaultValue={episode.policePack.phone} />
              <Field label="Risk factors" name="riskFactors" defaultValue={episode.policePack.riskFactors} />
              {episode.open ? (
                <Button type="submit" size="small">
                  Save police summary
                </Button>
              ) : null}
            </form>
            <PoliceCopy episode={episode} />
          </Card>

          <Card title="Return-home interview">
            {episode.returnInterview.completedAt ? (
              <Notice tone="green">
                Completed {formatWhen(episode.returnInterview.completedAt)}
                {episode.returnInterview.by ? ` · ${episode.returnInterview.by}` : ""}
              </Notice>
            ) : episode.returnInterview.dueAt ? (
              <Notice tone="amber">Due within 72 hours · by {formatWhen(episode.returnInterview.dueAt)}</Notice>
            ) : (
              <Notice tone="neutral">Due within 72 hours of return. Independent person.</Notice>
            )}
          </Card>
        </div>
      </div>
    </main>
  );
}

function Field({
  label,
  name,
  defaultValue,
}: {
  label: string;
  name: string;
  defaultValue: string;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
      {label}
      <textarea
        name={name}
        rows={2}
        defaultValue={defaultValue}
        className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
      />
    </label>
  );
}

function PoliceCopy({ episode }: { episode: MissingDetailView }) {
  const text = [
    `Missing from care · ${episode.preferredName} · ${episode.homeName}`,
    `Left: ${formatWhen(episode.reportedAt)}`,
    episode.riskLevel ? `Risk: ${labelRisk(episode.riskLevel)}` : "",
    episode.policePack.description ? `Description: ${episode.policePack.description}` : "",
    episode.policePack.lastSeenWearing ? `Wearing: ${episode.policePack.lastSeenWearing}` : "",
    episode.policePack.likelyPlaces ? `Likely places: ${episode.policePack.likelyPlaces}` : "",
    episode.policePack.phone ? `Phone: ${episode.policePack.phone}` : "",
    episode.policePack.riskFactors ? `Risk factors: ${episode.policePack.riskFactors}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div className="mt-3">
      <p className="m-0 mb-1 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
        Copy police summary
      </p>
      <pre className="m-0 overflow-x-auto whitespace-pre-wrap rounded-flat border border-[var(--glass-card-border)] bg-[var(--glass-input)] p-3 text-[length:var(--text-small)]">
        {text}
      </pre>
    </div>
  );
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

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(11, 16);
  return new Intl.DateTimeFormat("en-GB", {
    timeStyle: "short",
    timeZone: "Europe/London",
  }).format(date);
}

function labelRisk(value: "low" | "medium" | "high"): string {
  if (value === "high") return "High";
  if (value === "medium") return "Medium";
  return "Low";
}
