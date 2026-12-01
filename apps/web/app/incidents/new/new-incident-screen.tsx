import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { createAndSubmitIncident, saveIncidentDraft } from "../actions";

export type PersonOption = { id: string; preferredName: string; homeName: string };

export function NewIncidentScreen({
  summary,
  people,
  defaultType,
  defaultOccurredAt,
  error,
}: {
  summary: string;
  people: readonly PersonOption[];
  defaultType: "incident" | "physical_intervention" | "missing_episode";
  defaultOccurredAt: string;
  error: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Incidents"
        title={titleFor(defaultType)}
        description={summary}
        actions={
          <form action="/sign-out" method="post">
            <Button type="submit">Sign out</Button>
          </form>
        }
      />

      {error ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {error}
        </p>
      ) : null}

      {people.length === 0 ? (
        <Card title="Entry">
          <p className="m-0 text-ink-slate">No young people are in scope for a new record.</p>
        </Card>
      ) : (
        <form className="flex flex-col gap-[18px]">
          <Card title="Entry">
            <div className="grid gap-4 min-[901px]:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Type
                <select
                  name="type"
                  defaultValue={defaultType}
                  required
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  <option value="incident">Incident</option>
                  <option value="physical_intervention">Physical intervention</option>
                  <option value="missing_episode">Missing from care</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Young person
                <select
                  name="childId"
                  required
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  {people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.preferredName} · {person.homeName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Date and time
                <input
                  type="datetime-local"
                  name="occurredAt"
                  required
                  defaultValue={defaultOccurredAt}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Severity
                <select
                  name="severity"
                  defaultValue="medium"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                What happened
                <textarea
                  name="whatHappened"
                  required
                  rows={6}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Location
                <input
                  name="location"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Actions taken
                <textarea
                  name="actionsTaken"
                  rows={3}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
            </div>
          </Card>

          <Card title="Physical intervention details">
            <p className="m-0 mb-3 text-[length:var(--text-small)] text-ink-slate">
              Fill these when the type is a physical intervention.
            </p>
            <div className="grid gap-4 min-[901px]:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Technique
                <input
                  name="technique"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Duration (minutes)
                <input
                  name="durationMinutes"
                  type="number"
                  min={0}
                  max={240}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Injuries
                <input
                  name="injuries"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Debrief
                <textarea
                  name="debrief"
                  rows={3}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
            </div>
          </Card>

          <Card title="Send for review">
            <p className="m-0 mb-4 text-[length:var(--text-small)] text-ink-slate">
              High severity incidents need a Reg 40 notification trail after review.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button formAction={createAndSubmitIncident} type="submit" variant="primary">
                Submit for review
              </Button>
              <Button formAction={saveIncidentDraft} type="submit">
                Save draft
              </Button>
              <Button href="/incidents">Cancel</Button>
            </div>
          </Card>
        </form>
      )}
    </main>
  );
}

function titleFor(type: string): string {
  if (type === "physical_intervention") return "Physical intervention";
  if (type === "missing_episode") return "Missing from care";
  return "Report incident";
}
