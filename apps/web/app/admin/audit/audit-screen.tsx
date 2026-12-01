import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";

export type AuditItem = {
  id: string;
  at: string;
  actorType: string;
  action: string;
  objectType: string;
  objectId: string;
};

export function AuditScreen({ summary, events }: { summary: string; events: readonly AuditItem[] }) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Admin" title="Audit log" description={summary} />
      <Card title="Events">
        <Button href="/admin/audit/export">Download CSV</Button>
        {events.length === 0 ? <p className="m-0">No events yet.</p> : null}
        <ul className="m-0 list-none p-0">
          {events.map((event) => (
            <li key={event.id} className="border-t border-[var(--hairline)] py-2">
              {event.at} · {event.actorType} · {event.action} · {event.objectType} · {event.objectId}
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
