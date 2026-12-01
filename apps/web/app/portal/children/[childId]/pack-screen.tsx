import { Card } from "../../../../components/card";
import { PageHeader } from "../../../../components/page-header";

export type ChildPack = {
  id: string;
  periodStart: string;
  periodEnd: string;
  recordIds: string[];
};

export function ChildPackScreen({ reference, packs }: { reference: string; packs: readonly ChildPack[] }) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Portal"
        title={reference}
        description="Approved packs shared with your authority. Record text stays in the home."
      />
      <Card title="Packs">
        {packs.length === 0 ? <p className="m-0">No approved pack has been shared.</p> : null}
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {packs.map((pack) => (
            <li key={pack.id} className="border-t border-[var(--hairline)] pt-3">
              <p className="m-0 font-semibold">
                {pack.periodStart} to {pack.periodEnd}
              </p>
              <p className="m-0 text-ink-slate">Sources: {pack.recordIds.join(", ") || "None listed"}</p>
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
