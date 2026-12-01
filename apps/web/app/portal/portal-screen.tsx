import { Card } from "../../components/card";
import { PageHeader } from "../../components/page-header";

export type PortalChildItem = {
  childId: string;
  reference: string;
  packs: { id: string }[];
};

export function PortalScreen({ summary, children }: { summary: string; children: readonly PortalChildItem[] }) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Portal"
        title="Children placed"
        description={summary}
      />
      <Card title="Children">
        {children.length === 0 ? <p className="m-0">No children are open to you. Check the agreement.</p> : null}
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {children.map((child) => (
            <li key={child.childId} className="border-t border-[var(--hairline)] pt-3">
              <a className="font-semibold" href={`/portal/children/${child.childId}`}>
                {child.reference}
              </a>
              <p className="m-0 text-ink-slate">{child.packs.length} approved packs</p>
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
