import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { createAndSubmitHealthEducation } from "../actions";

export type PersonOption = { id: string; preferredName: string; homeName: string };

export function NewHealthEducationScreen({
  summary,
  people,
  defaultType,
  defaultOccurredAt,
  error,
}: {
  summary: string;
  people: readonly PersonOption[];
  defaultType: "health" | "education";
  defaultOccurredAt: string;
  error: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title={defaultType === "health" ? "Add appointment" : "Record attendance"}
        description={summary}
        actions={<Button href="/health-education">Cancel</Button>}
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
        <form action={createAndSubmitHealthEducation} className="flex flex-col gap-[18px]">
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
                  <option value="health">Health</option>
                  <option value="education">Education</option>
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
                Appointment type
                <input
                  name="appointmentType"
                  placeholder="Dentist, optician, CAMHS…"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Education setting
                <input
                  name="setting"
                  placeholder="School or provision"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Attendance
                <select
                  name="attendance"
                  defaultValue=""
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  <option value="">Not set</option>
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                  <option value="late">Late</option>
                  <option value="not_applicable">Not applicable</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                What happened
                <textarea
                  name="whatHappened"
                  required
                  rows={5}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Outcome
                <textarea
                  name="outcome"
                  rows={2}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Notes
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
            <Button href="/health-education">Cancel</Button>
          </div>
        </form>
      )}
    </main>
  );
}
