// T-081. FR-COM-1 / FR-COM-2.
// A pack is record ids only. A commissioner cannot see it until it is approved and shared.

import { randomUUID } from "node:crypto";
import { enqueueOutbox } from "../integration/public";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

const editors = new Set(["registered_manager", "responsible_individual"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export class PackValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PackValidationError";
  }
}

export type EvidencePackRow = {
  id: string;
  childId: string;
  periodStart: string;
  periodEnd: string;
  status: "draft" | "approved";
  recordIds: string[];
  sharedWithAuthorityId: string | null;
  approvedAt: string | null;
};

export async function createEvidencePack(
  db: RequestDb,
  context: RequestContext,
  input: { childId: string; periodStart: string; periodEnd: string; recordIds: readonly string[] },
): Promise<EvidencePackRow> {
  assertEditor(context);
  const childId = cleanUuid(input.childId);
  const recordIds = uniqueIds(input.recordIds);
  if (!datePattern.test(input.periodStart) || !datePattern.test(input.periodEnd) || input.periodEnd < input.periodStart) {
    throw new PackValidationError("Choose a start and end date.");
  }
  if (recordIds.length === 0) throw new PackValidationError("Add at least one signed record.");
  const child = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text FROM child WHERE id = ${childId}::uuid LIMIT 1
  `;
  if (!child[0]) throw new AccessDeniedError();
  const signed = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text
    FROM care_record
    WHERE child_id = ${childId}::uuid
      AND status = 'signed'
      AND id = ANY(${recordIds}::uuid[])
  `;
  if (signed.length !== recordIds.length) throw new PackValidationError("Every record must be a signed record for this child.");
  const id = randomUUID();
  const contents = JSON.stringify({ records: recordIds });
  await db.$executeRaw`
    INSERT INTO evidence_pack (
      id, tenant_id, child_id, period_start, period_end, contents, status, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${childId}::uuid,
      ${input.periodStart}::date,
      ${input.periodEnd}::date,
      ${contents}::jsonb,
      'draft',
      ${context.userId}::uuid
    )
  `;
  return {
    id,
    childId,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    status: "draft",
    recordIds,
    sharedWithAuthorityId: null,
    approvedAt: null,
  };
}

export async function listEvidencePacks(db: RequestDb, context: RequestContext): Promise<EvidencePackRow[]> {
  assertEditor(context);
  const rows = await db.$queryRaw<Array<PackSql>>`
    SELECT id::text, child_id::text, period_start::text, period_end::text, status,
           contents, shared_with_authority_id::text, approved_at
    FROM evidence_pack
    ORDER BY created_at DESC
  `;
  return rows.map(mapPack);
}

export async function getEvidencePack(db: RequestDb, context: RequestContext, id: string): Promise<EvidencePackRow> {
  assertEditor(context);
  const packId = cleanUuid(id);
  const rows = await db.$queryRaw<Array<PackSql>>`
    SELECT id::text, child_id::text, period_start::text, period_end::text, status,
           contents, shared_with_authority_id::text, approved_at
    FROM evidence_pack
    WHERE id = ${packId}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  return mapPack(row);
}

export async function approveEvidencePack(db: RequestDb, context: RequestContext, id: string): Promise<EvidencePackRow> {
  assertEditor(context);
  const packId = cleanUuid(id);
  const updated = await db.$executeRaw`
    UPDATE evidence_pack
    SET status = 'approved',
        approved_by = ${context.userId}::uuid,
        approved_at = now()
    WHERE id = ${packId}::uuid
      AND status = 'draft'
  `;
  if (Number(updated) !== 1) throw new PackValidationError("Only a draft can be approved.");
  const pack = await getEvidencePack(db, context, packId);
  await enqueueOutbox(db, context, "evidence_pack.approved", { evidencePackId: pack.id, childId: pack.childId });
  return pack;
}

export async function shareEvidencePack(
  db: RequestDb,
  context: RequestContext,
  id: string,
  authorityId: string,
): Promise<EvidencePackRow> {
  assertEditor(context);
  const packId = cleanUuid(id);
  const authority = cleanUuid(authorityId);
  const updated = await db.$executeRaw`
    UPDATE evidence_pack
    SET shared_with_authority_id = ${authority}::uuid
    WHERE id = ${packId}::uuid
      AND status = 'approved'
  `;
  if (Number(updated) !== 1) throw new PackValidationError("Approve the pack before sharing it.");
  return getEvidencePack(db, context, packId);
}

type PackSql = {
  id: string;
  child_id: string;
  period_start: string;
  period_end: string;
  status: string;
  contents: unknown;
  shared_with_authority_id: string | null;
  approved_at: Date | null;
};

function mapPack(row: PackSql): EvidencePackRow {
  return {
    id: row.id,
    childId: row.child_id,
    periodStart: row.period_start.slice(0, 10),
    periodEnd: row.period_end.slice(0, 10),
    status: row.status === "approved" ? "approved" : "draft",
    recordIds: recordIdsFrom(row.contents),
    sharedWithAuthorityId: row.shared_with_authority_id,
    approvedAt: row.approved_at ? row.approved_at.toISOString() : null,
  };
}

function recordIdsFrom(contents: unknown): string[] {
  if (!contents || typeof contents !== "object" || !("records" in contents)) return [];
  const records = (contents as { records?: unknown }).records;
  if (!Array.isArray(records)) return [];
  return records.filter((item): item is string => typeof item === "string");
}

function uniqueIds(values: readonly string[]): string[] {
  const ids = [...new Set(values.map((value) => value.trim().toLowerCase()))];
  if (ids.some((id) => !uuidPattern.test(id))) throw new PackValidationError("Use signed record ids.");
  return ids;
}

function cleanUuid(value: string): string {
  const id = value.trim().toLowerCase();
  if (!uuidPattern.test(id)) throw new PackValidationError("Choose a valid id.");
  return id;
}

function assertEditor(context: RequestContext) {
  if (!editors.has(context.role)) throw new AccessDeniedError();
}
