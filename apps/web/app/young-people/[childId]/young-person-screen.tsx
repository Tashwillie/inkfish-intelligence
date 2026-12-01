import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { EmptyState } from "../../../components/empty-state";
import { PageHeader } from "../../../components/page-header";
import type { YoungPersonRow } from "../young-people-screen";
import { PersonTabs } from "./person-tabs";

export type ChronologyRow = {
  id: string;
  type: string;
  occurredAt: string;
  summary: string;
  standards: readonly string[];
};

const typeOptions = [
  { value: "", label: "All types" },
  { value: "daily_log", label: "Daily log" },
  { value: "incident", label: "Incident" },
  { value: "physical_intervention", label: "Physical intervention" },
  { value: "missing_episode", label: "Missing episode" },
  { value: "medication_event", label: "Medication" },
  { value: "key_work", label: "Key work" },
  { value: "education", label: "Education" },
  { value: "health", label: "Health" },
  { value: "complaint", label: "Complaint" },
  { value: "handover", label: "Handover" },
  { value: "voice_of_child", label: "Voice of the child" },
  { value: "family_time", label: "Family time" },
  { value: "safeguarding_concern", label: "Safeguarding" },
] as const;

export function YoungPersonScreen({
  summary,
  person,
  chronology,
  type,
  from,
  to,
  loadError,
}: {
  summary: string;
  person: YoungPersonRow | null;
  chronology: readonly ChronologyRow[];
  type: string;
  from: string;
  to: string;
  loadError: string | null;
}) {
  const title = person?.preferredName ?? "Young person record";
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Young people"
        title={title}
        description={summary}
        actions={
          <form action="/sign-out" method="post">
            <Button type="submit">Sign out</Button>
          </form>
        }
      />

      {person ? <PersonTabs childId={person.id} active="record" /> : null}

      {loadError ? (
        <Card title="Young person record">
          <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
            {loadError}
          </p>
        </Card>
      ) : person ? (
        <>
          <Card title="Key information">
            <dl className="m-0 grid gap-3 min-[901px]:grid-cols-2">
              <Detail label="Legal name" value={person.legalName} />
              <Detail label="Reference" value={person.pseudonymousId} />
              <Detail label="Home" value={person.homeName} />
              <Detail label="Age" value={person.ageYears === null ? "Not recorded" : String(person.ageYears)} />
              <Detail label="Legal status" value={person.legalStatus} />
              <Detail label="Authority" value={person.authorityName ?? "Not recorded"} />
              <Detail label="Placed" value={formatDate(person.placedAt)} />
              <Detail label="Left" value={person.leftAt ? formatDate(person.leftAt) : "Living here"} />
            </dl>
          </Card>

          <Card title="Chronology">
            <p className="m-0 mb-3 text-[length:var(--text-small)] text-ink-slate">
              Built automatically from signed records.
            </p>
            <form method="get" className="mb-4 flex flex-wrap gap-3 items-end">
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Type
                <select
                  name="type"
                  defaultValue={type}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  {typeOptions.map((option) => (
                    <option key={option.value || "all"} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                From
                <input
                  type="date"
                  name="from"
                  defaultValue={from}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                To
                <input
                  type="date"
                  name="to"
                  defaultValue={to}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <Button type="submit" variant="primary">
                Apply filters
              </Button>
            </form>

            {chronology.length === 0 ? (
              <EmptyState icon={null} title="No signed records yet">
                Chronology entries appear when a record is signed for this young person.
              </EmptyState>
            ) : (
              <ol className="m-0 flex list-none flex-col gap-3 p-0">
                {chronology.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-flat border border-[var(--glass-card-border)] bg-[var(--glass-card)] p-3"
                  >
                    <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                      {formatDateTime(entry.occurredAt)} · {labelType(entry.type)}
                    </p>
                    <p className="m-0 mt-1 font-semibold">{entry.summary}</p>
                    {entry.standards.length > 0 ? (
                      <p className="m-0 mt-1 text-[length:var(--text-small)] text-ink-slate">
                        Standards: {entry.standards.join(", ")}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </>
      ) : null}
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
        {label}
      </dt>
      <dd className="m-0 font-semibold">{value}</dd>
    </div>
  );
}

function formatDate(value: string | null): string {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function labelType(type: string): string {
  return type.replaceAll("_", " ");
}
