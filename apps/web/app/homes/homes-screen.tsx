import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { EmptyState } from "../../components/empty-state";
import { PageHeader } from "../../components/page-header";

export type HomeRow = {
  id: string;
  name: string;
  ofstedUrn: string | null;
  capacity: number;
  managerName: string | null;
  statementRecorded: boolean;
};

export function HomesScreen({
  summary,
  homes,
  loadError,
}: {
  summary: string;
  homes: readonly HomeRow[];
  loadError: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Overview"
        title="Homes"
        description={summary}
        actions={
          <form action="/sign-out" method="post">
            <Button type="submit">Sign out</Button>
          </form>
        }
      />
      {loadError ? (
        <Card title="Homes">
          <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
            {loadError}
          </p>
        </Card>
      ) : homes.length === 0 ? (
        <Card title="Homes" flush>
          <EmptyState icon={null} title="No homes yet">
            Homes appear here when the organisation has recorded them.
          </EmptyState>
        </Card>
      ) : (
        homes.map((home) => (
          <Card
            key={home.id}
            title={home.name}
            actions={
              <a href={`/homes/${home.id}`} className="text-[length:var(--text-small)] font-semibold">
                Open home
              </a>
            }
          >
            <dl className="m-0 grid gap-3 min-[901px]:grid-cols-2">
              <Detail label="Ofsted URN" value={home.ofstedUrn ?? "Not recorded"} />
              <Detail label="Places" value={String(home.capacity)} note="The most children this home can take." />
              <Detail label="Registered manager" value={home.managerName ?? "Not recorded"} />
              <Detail label="Statement of purpose" value={home.statementRecorded ? "Recorded" : "Not recorded"} />
            </dl>
          </Card>
        ))
      )}
    </main>
  );
}

function Detail({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">{label}</dt>
      <dd className="m-0 font-semibold">{value}</dd>
      {note ? <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{note}</p> : null}
    </div>
  );
}
