import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { SuggestedTags } from "../../../components/suggested-tags";
import { VoiceDictate } from "../../../components/voice-dictate";
import { createAndSubmitLog, saveDraftLog } from "../actions";
import { OfflineLogForm } from "./offline-log-form";

export type PersonOption = { id: string; preferredName: string; homeName: string };
export type StandardOption = { code: string; title: string };

export function NewLogScreen({
  summary,
  people,
  standards,
  defaultOccurredAt,
  error,
}: {
  summary: string;
  people: readonly PersonOption[];
  standards: readonly StandardOption[];
  defaultOccurredAt: string;
  error: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Daily logs"
        title="New daily log"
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
          <p className="m-0 text-ink-slate">No young people are in scope for a new log.</p>
        </Card>
      ) : (
        <OfflineLogForm>
          <Card title="Entry">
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
                Date and time
                <input
                  type="datetime-local"
                  name="occurredAt"
                  required
                  defaultValue={defaultOccurredAt}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Staff present
                <input
                  name="staffPresent"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <div id="dictate" className="flex flex-col gap-2 min-[901px]:col-span-2">
                <span className="text-[length:var(--text-small)] font-bold">What happened</span>
                <VoiceDictate targetId="log-what-happened" />
                <textarea
                  id="log-what-happened"
                  name="whatHappened"
                  required
                  rows={6}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </div>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                In the child&apos;s own words
                <textarea
                  name="childWords"
                  rows={3}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
            </div>
          </Card>

          <Card title="Quality Standards">
            <SuggestedTags sourceId="log-what-happened" standards={standards} />
            <p className="m-0 mb-3 text-[length:var(--text-small)] text-ink-slate">
              Tag at least one Quality Standard before you send for sign-off.
            </p>
            <ul className="m-0 grid list-none gap-2 p-0 min-[901px]:grid-cols-2">
              {standards.map((standard) => (
                <li key={standard.code}>
                  <label className="flex min-h-11 items-start gap-2 text-[length:var(--text-small)] font-semibold max-[900px]:items-center">
                    <input type="checkbox" name="standards" value={standard.code} className="mt-1 size-4" />
                    <span>
                      {standard.code} {standard.title}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Sign and send">
            <p className="m-0 mb-4 text-[length:var(--text-small)] text-ink-slate">
              Confirm the entry is accurate, then send it for sign-off. Save a draft if you are not ready.
              Drafts stay on this tablet for 12 hours and sync when you are back online.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button formAction={createAndSubmitLog} type="submit" variant="primary">
                Sign and submit
              </Button>
              <Button formAction={saveDraftLog} type="submit">
                Save draft
              </Button>
              <Button href="/logs">Cancel</Button>
            </div>
          </Card>
        </OfflineLogForm>
      )}
    </main>
  );
}
