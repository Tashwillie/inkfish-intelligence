import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { startMissingEpisode } from "../actions";

export type PersonOption = { id: string; preferredName: string; homeName: string };

export function NewMissingScreen({
  summary,
  people,
  defaultOccurredAt,
  error,
}: {
  summary: string;
  people: readonly PersonOption[];
  defaultOccurredAt: string;
  error: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Incidents"
        title="Start missing episode"
        description={summary}
        actions={<Button href="/missing">Cancel</Button>}
      />

      {error ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {error}
        </p>
      ) : null}

      {people.length === 0 ? (
        <Card title="Episode">
          <p className="m-0 text-ink-slate">No young people are in scope.</p>
        </Card>
      ) : (
        <form action={startMissingEpisode} className="flex flex-col gap-[18px]">
          <Card title="Who and when">
            <div className="grid gap-4 min-[901px]:grid-cols-2">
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
                Left at
                <input
                  type="datetime-local"
                  name="occurredAt"
                  required
                  defaultValue={defaultOccurredAt}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Risk rating
                <select
                  name="riskLevel"
                  defaultValue="high"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                What happened
                <textarea
                  name="whatHappened"
                  required
                  rows={4}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
            </div>
          </Card>

          <Card title="Police pack (optional now)">
            <div className="grid gap-4">
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Description
                <textarea
                  name="description"
                  rows={2}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Last seen wearing
                <input
                  name="lastSeenWearing"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Likely places
                <input
                  name="likelyPlaces"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Phone
                <input
                  name="phone"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Risk factors
                <textarea
                  name="riskFactors"
                  rows={2}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
            </div>
          </Card>

          <Card title="Start protocol">
            <p className="m-0 mb-4 text-[length:var(--text-small)] text-ink-slate">
              Starting opens the live episode and starts the timers on the agreed protocol.
            </p>
            <Button type="submit" variant="primary">
              Start missing episode
            </Button>
          </Card>
        </form>
      )}
    </main>
  );
}
