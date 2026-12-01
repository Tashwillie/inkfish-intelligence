// T-071. FR-AI-4. DECISION-14.
// Scope is applied in the WHERE clause, before the distance sort.
// The stub embedder never leaves this process.

import { createHash, randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export const STUB_EMBEDDING_MODEL = "stub-v1";
export const STUB_EMBEDDING_WIDTH = 8;

const readerRoles = new Set([
  "responsible_individual",
  "registered_manager",
  "shift_lead",
  "residential_support_worker",
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function stubEmbedding(text: string): number[] {
  const digest = createHash("sha256").update(text).digest();
  return Array.from({ length: STUB_EMBEDDING_WIDTH }, (_, index) => {
    const byte = digest[index] ?? 0;
    return Math.round(((byte / 127.5) - 1) * 1000) / 1000;
  });
}

export async function storeSignedEmbedding(
  db: RequestDb,
  context: RequestContext,
  input: { recordId: string; text: string },
): Promise<{ id: string }> {
  assertReader(context);
  if (!uuidPattern.test(input.recordId)) throw new AccessDeniedError();
  const records = await db.$queryRaw<Array<{ home_id: string; child_id: string }>>`
    SELECT home_id::text, child_id::text
    FROM care_record
    WHERE id = ${input.recordId.toLowerCase()}::uuid
      AND status = 'signed'
    LIMIT 1
  `;
  const record = records[0];
  if (!record) throw new AccessDeniedError();
  const id = randomUUID();
  const vector = vectorLiteral(stubEmbedding(input.text));
  await db.$executeRaw`
    INSERT INTO record_embedding (
      id, tenant_id, record_id, home_id, child_id, model_id, embedding, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${input.recordId.toLowerCase()}::uuid,
      ${record.home_id}::uuid,
      ${record.child_id}::uuid,
      ${STUB_EMBEDDING_MODEL},
      ${vector}::vector,
      ${context.userId}::uuid
    )
    ON CONFLICT (record_id, model_id) DO UPDATE
      SET embedding = EXCLUDED.embedding
  `;
  return { id };
}

export async function searchSignedRecords(
  db: RequestDb,
  context: RequestContext,
  input: { query: string; childId?: string | null; limit?: number },
): Promise<Array<{ recordId: string }>> {
  assertReader(context);
  const limit = Math.min(Math.max(input.limit ?? 5, 1), 20);
  const childId = input.childId && uuidPattern.test(input.childId) ? input.childId.toLowerCase() : null;
  const homes = context.role === "responsible_individual" ? null : [...context.homeIds];
  const vector = vectorLiteral(stubEmbedding(input.query));
  const rows = await db.$queryRaw<Array<{ record_id: string }>>`
    SELECT record_id::text
    FROM record_embedding
    WHERE model_id = ${STUB_EMBEDDING_MODEL}
      AND (${homes}::uuid[] IS NULL OR home_id = ANY(${homes}::uuid[]))
      AND (${childId}::uuid IS NULL OR child_id = ${childId}::uuid)
    ORDER BY embedding <=> ${vector}::vector
    LIMIT ${limit}
  `;
  return rows.map((row) => ({ recordId: row.record_id }));
}

function vectorLiteral(values: readonly number[]): string {
  return `[${values.join(",")}]`;
}

function assertReader(context: RequestContext) {
  if (!readerRoles.has(context.role)) throw new AccessDeniedError();
}
