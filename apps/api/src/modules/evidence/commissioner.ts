// T-083. FR-COM-2 / FR-COM-3.
// Commissioners see children their agreement already allows, and approved shared packs only.

import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PortalChild = {
  childId: string;
  reference: string;
  packs: PortalPack[];
};

export type PortalPack = {
  id: string;
  periodStart: string;
  periodEnd: string;
  recordIds: string[];
};

export function groupPortalChildren(
  children: readonly { id: string; reference: string }[],
  packs: readonly (PortalPack & { childId: string })[],
): PortalChild[] {
  return children.map((child) => ({
    childId: child.id,
    reference: child.reference,
    packs: packs
      .filter((pack) => pack.childId === child.id)
      .map(({ childId: _childId, ...pack }) => pack),
  }));
}

export async function commissionerOverview(db: RequestDb, context: RequestContext): Promise<PortalChild[]> {
  assertCommissioner(context);
  const children = await db.$queryRaw<Array<{ id: string; reference: string }>>`
    SELECT id::text, pseudonymous_id AS reference
    FROM child
    WHERE left_at IS NULL OR left_at > now()
    ORDER BY pseudonymous_id
  `;
  const packs = await loadPacks(db, null);
  return groupPortalChildren(children, packs);
}

export async function commissionerChildPacks(
  db: RequestDb,
  context: RequestContext,
  childId: string,
): Promise<PortalChild> {
  assertCommissioner(context);
  const id = childId.trim().toLowerCase();
  if (!uuidPattern.test(id)) throw new AccessDeniedError();
  const children = await db.$queryRaw<Array<{ id: string; reference: string }>>`
    SELECT id::text, pseudonymous_id AS reference
    FROM child
    WHERE id = ${id}::uuid
      AND (left_at IS NULL OR left_at > now())
    LIMIT 1
  `;
  const child = children[0];
  if (!child) throw new AccessDeniedError();
  const packs = await loadPacks(db, id);
  return { childId: child.id, reference: child.reference, packs };
}

async function loadPacks(db: RequestDb, childId: string | null): Promise<Array<PortalPack & { childId: string }>> {
  const rows = await db.$queryRaw<
    Array<{ id: string; child_id: string; period_start: string; period_end: string; contents: unknown }>
  >`
    SELECT id::text, child_id::text, period_start::text, period_end::text, contents
    FROM evidence_pack
    WHERE status = 'approved'
      AND (${childId}::uuid IS NULL OR child_id = ${childId}::uuid)
    ORDER BY period_end DESC
  `;
  return rows.map((row) => ({
    id: row.id,
    childId: row.child_id,
    periodStart: row.period_start.slice(0, 10),
    periodEnd: row.period_end.slice(0, 10),
    recordIds: recordIdsFrom(row.contents),
  }));
}

function recordIdsFrom(contents: unknown): string[] {
  if (!contents || typeof contents !== "object" || !("records" in contents)) return [];
  const records = (contents as { records?: unknown }).records;
  if (!Array.isArray(records)) return [];
  return records.filter((item): item is string => typeof item === "string");
}

function assertCommissioner(context: RequestContext) {
  if (context.role !== "commissioner") throw new AccessDeniedError();
}
