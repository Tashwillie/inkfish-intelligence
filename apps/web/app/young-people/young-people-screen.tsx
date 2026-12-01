import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { EmptyState } from "../../components/empty-state";
import { PageHeader } from "../../components/page-header";

export type YoungPersonRow = {
  id: string;
  preferredName: string;
  legalName: string;
  pseudonymousId: string;
  homeName: string;
  ageYears: number | null;
  legalStatus: string;
  authorityName: string | null;
  placedAt: string | null;
  leftAt: string | null;
};

export type HomeOption = { id: string; name: string };

export function YoungPeopleScreen({
  summary,
  people,
  homes,
  status,
  homeId,
  loadError,
}: {
  summary: string;
  people: readonly YoungPersonRow[];
  homes: readonly HomeOption[];
  status: "current" | "former" | "all";
  homeId: string | null;
  loadError: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title="Young people"
        description={summary}
        actions={
          <form action="/sign-out" method="post">
            <Button type="submit">Sign out</Button>
          </form>
        }
      />

      <Card title="Filters">
        <form method="get" className="flex flex-wrap gap-3 items-end">
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Status
            <select
              name="status"
              defaultValue={status}
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="current">Current</option>
              <option value="former">Former residents</option>
              <option value="all">All</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Home
            <select
              name="homeId"
              defaultValue={homeId ?? ""}
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="">All homes</option>
              {homes.map((home) => (
                <option key={home.id} value={home.id}>
                  {home.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="primary">
            Apply filters
          </Button>
        </form>
      </Card>

      {loadError ? (
        <Card title="Young people">
          <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
            {loadError}
          </p>
        </Card>
      ) : people.length === 0 ? (
        <Card title="Young people" flush>
          <EmptyState icon={null} title="No young people yet">
            Young people appear here when a placement has been recorded for a home you can see.
          </EmptyState>
        </Card>
      ) : (
        people.map((person) => (
          <Card
            key={person.id}
            title={person.preferredName}
            actions={
              <a
                href={`/young-people/${person.id}`}
                className="text-[length:var(--text-small)] font-semibold"
              >
                Open record
              </a>
            }
          >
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
        ))
      )}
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
