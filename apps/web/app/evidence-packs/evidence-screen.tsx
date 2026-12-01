import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { PageHeader } from "../../components/page-header";
import { approvePackAction, createPackAction, sharePackAction } from "./actions";

export type PackItem = {
  id: string;
  childId: string;
  periodStart: string;
  periodEnd: string;
  status: "draft" | "approved";
  recordIds: string[];
  sharedWithAuthorityId: string | null;
};

export type PackChild = { id: string; preferredName: string; homeName: string };

export function EvidencePacksScreen({
  summary,
  people,
  packs,
  loadError,
}: {
  summary: string;
  people: readonly PackChild[];
  packs: readonly PackItem[];
  loadError: string | null;
}) {
  const names = new Map(people.map((person) => [person.id, person.preferredName]));
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Admin" title="Evidence packs" description={summary} />
      {loadError ? <p className="m-0">{loadError}</p> : null}
      <Card title="New pack">
        <form action={createPackAction} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 font-semibold" htmlFor="pack-child">
            Child
            <select id="pack-child" name="childId" className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" required>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.preferredName} · {person.homeName}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-3">
            <label className="flex flex-col gap-1 font-semibold" htmlFor="pack-from">
              From
              <input id="pack-from" name="periodStart" type="date" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold" htmlFor="pack-to">
              To
              <input id="pack-to" name="periodEnd" type="date" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
            </label>
          </div>
          <label className="flex flex-col gap-1 font-semibold" htmlFor="pack-records">
            Signed record ids
            <textarea id="pack-records" name="recordIds" rows={2} required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-[inherit] font-normal" />
          </label>
          <Button type="submit" variant="primary">Create draft</Button>
        </form>
      </Card>
      <Card title="Packs">
        {packs.length === 0 ? <p className="m-0">No packs yet.</p> : null}
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {packs.map((pack) => (
            <li key={pack.id} className="flex flex-col gap-2 border-t border-[var(--hairline)] pt-3">
              <p className="m-0 font-semibold">
                {names.get(pack.childId) ?? "Child"} · {pack.periodStart} to {pack.periodEnd}
              </p>
              <p className="m-0">
                {pack.status === "approved" ? "Approved" : "Draft"} · {pack.recordIds.length} signed records
                {pack.sharedWithAuthorityId ? " · Shared" : ""}
              </p>
              {pack.status === "draft" ? (
                <form action={approvePackAction}>
                  <input type="hidden" name="packId" value={pack.id} />
                  <Button type="submit" size="small">Approve</Button>
                </form>
              ) : (
                <form action={sharePackAction} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="packId" value={pack.id} />
                  <label className="flex flex-col gap-1 font-semibold" htmlFor={`share-${pack.id}`}>
                    Placing authority id
                    <input id={`share-${pack.id}`} name="authorityId" required defaultValue={pack.sharedWithAuthorityId ?? ""} className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
                  </label>
                  <Button type="submit" size="small">Share</Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
