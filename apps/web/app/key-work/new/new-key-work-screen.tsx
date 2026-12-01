import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { createAndSubmitKeyWork } from "../actions";

export type PersonOption = { id: string; preferredName: string; homeName: string };

export function NewKeyWorkScreen({
  summary,
  people,
  defaultType,
  defaultOccurredAt,
  error,
}: {
  summary: string;
  people: readonly PersonOption[];
  defaultType: "key_work" | "family_time" | "voice_of_child";
  defaultOccurredAt: string;
  error: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title={titleFor(defaultType)}
        description={summary}
        actions={<Button href="/key-work">Cancel</Button>}
      />

      {error ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {error}
        </p>
      ) : null}

      {people.length === 0 ? (
        <Card title="Entry">
          <p className="m-0 text-ink-slate">No young people are in scope for a new note.</p>
        </Card>
      ) : (
        <form action={createAndSubmitKeyWork} className="flex flex-col gap-[18px]">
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
                  <option value="key_work">Key work</option>
                  <option value="family_time">Family time</option>
                  <option value="voice_of_child">Voice of the child</option>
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
                Theme or goals
                <input
                  name="goals"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Who with
                <input
                  name="whoWith"
                  placeholder="For family time"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Location
                <input
                  name="location"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                What happened
                <textarea
                  name="whatHappened"
                  rows={5}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                In their own words
                <textarea
                  name="childWords"
                  rows={3}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Context
                <input
                  name="context"
                  placeholder="For voice notes"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                What happens next
                <textarea
                  name="notes"
                  rows={2}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
            </div>
          </Card>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary">
              Save and send for review
            </Button>
            <Button href="/key-work">Cancel</Button>
          </div>
        </form>
      )}
    </main>
  );
}

function titleFor(type: "key_work" | "family_time" | "voice_of_child"): string {
  if (type === "family_time") return "Record family time";
  if (type === "voice_of_child") return "Voice of the child";
  return "Record key work";
}
