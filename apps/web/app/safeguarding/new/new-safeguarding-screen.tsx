import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { createAndSubmitSafeguarding } from "../actions";

export type PersonOption = { id: string; preferredName: string; homeName: string };
export type NamedPersonOption = { id: string; name: string; role: string };

export function NewSafeguardingScreen({
  summary,
  people,
  namedPeople,
  defaultType,
  defaultOccurredAt,
  error,
}: {
  summary: string;
  people: readonly PersonOption[];
  namedPeople: readonly NamedPersonOption[];
  defaultType: "safeguarding_concern" | "complaint";
  defaultOccurredAt: string;
  error: string | null;
}) {
  const isConcern = defaultType === "safeguarding_concern";

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title={isConcern ? "Record concern" : "Record complaint"}
        description={summary}
        actions={<Button href="/safeguarding">Cancel</Button>}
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
        <form action={createAndSubmitSafeguarding} className="flex flex-col gap-[18px]">
          <input type="hidden" name="type" value={defaultType} />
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

              {isConcern ? (
                <>
                  <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                    Category
                    <select
                      name="category"
                      required
                      defaultValue="concern"
                      className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                    >
                      <option value="concern">Concern</option>
                      <option value="allegation">Allegation</option>
                      <option value="exploitation">Exploitation risk</option>
                      <option value="online">Online contact</option>
                      <option value="other">Other</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                    About
                    <input
                      name="about"
                      placeholder="Who or what the concern is about"
                      className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                    Referred to
                    <input
                      name="referredTo"
                      placeholder="Social worker, LADO, police"
                      className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                    Owner
                    <input
                      name="owner"
                      placeholder="RM, RI or named lead"
                      className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                    Progress
                    <select
                      name="progress"
                      defaultValue="open"
                      className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                    >
                      <option value="open">Open</option>
                      <option value="investigation">Investigation</option>
                      <option value="strategy">Strategy meeting</option>
                      <option value="closed">Closed</option>
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                    Kind
                    <select
                      name="kind"
                      defaultValue="complaint"
                      className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                    >
                      <option value="complaint">Complaint</option>
                      <option value="compliment">Compliment</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                    Who raised it
                    <input
                      name="complainant"
                      required
                      className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                    About
                    <input
                      name="about"
                      className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                    Stage
                    <select
                      name="stage"
                      defaultValue="received"
                      className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                    >
                      <option value="received">Received</option>
                      <option value="investigating">Investigating</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                    Due
                    <input
                      type="datetime-local"
                      name="dueAt"
                      className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                    />
                  </label>
                </>
              )}

              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                What happened
                <textarea
                  name="whatHappened"
                  rows={5}
                  required
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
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

          {isConcern ? (
            <Card title="Alert named people">
              <p className="m-0 mb-3 text-[length:var(--text-small)] text-ink-slate">
                Concerns must flag at least one named person. Do not use a shared inbox.
              </p>
              {namedPeople.length === 0 ? (
                <p className="m-0 font-semibold text-[var(--status-red-fg)]">
                  No named people are available to alert.
                </p>
              ) : (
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
              )}
            </Card>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary">
              Save and send for review
            </Button>
            <Button href="/safeguarding">Cancel</Button>
          </div>
        </form>
      )}
    </main>
  );
}

function labelRole(role: string): string {
  if (role === "registered_manager") return "Registered manager";
  if (role === "responsible_individual") return "Responsible individual";
  if (role === "shift_lead") return "Shift lead";
  return role.replaceAll("_", " ");
}
