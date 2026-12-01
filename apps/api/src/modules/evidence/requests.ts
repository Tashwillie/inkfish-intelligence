// T-084. FR-COM-2.
// A commissioner asks about a pack they can see. A manager replies. This is not a referral.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const managers = new Set(["registered_manager", "responsible_individual"]);

export class RequestValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RequestValidationError";
  }
}

export type RequestMessage = {
  id: string;
  evidencePackId: string;
  kind: "request" | "response";
  message: string;
  status: "open" | "answered";
  createdAt: string;
};

export async function listRequestThread(db: RequestDb, context: RequestContext): Promise<RequestMessage[]> {
  if (context.role !== "commissioner" && !managers.has(context.role)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<Array<RequestSql>>`
    SELECT id::text, evidence_pack_id::text, kind, message, status, created_at
    FROM commissioner_request
    ORDER BY created_at
  `;
  return rows.map(mapRow);
}

export async function createRequest(
  db: RequestDb,
  context: RequestContext,
  input: { evidencePackId: string; message: string },
): Promise<RequestMessage> {
  if (context.role !== "commissioner" || !context.authorityId) throw new AccessDeniedError();
  return insertMessage(db, context, {
    evidencePackId: input.evidencePackId,
    message: input.message,
    kind: "request",
    authorityId: context.authorityId,
  });
}

export async function replyToRequest(
  db: RequestDb,
  context: RequestContext,
  input: { evidencePackId: string; message: string },
): Promise<RequestMessage> {
  if (!managers.has(context.role)) throw new AccessDeniedError();
  const packId = clean(input.evidencePackId);
  const packs = await db.$queryRaw<Array<{ authority_id: string | null }>>`
    SELECT shared_with_authority_id::text AS authority_id
    FROM evidence_pack
    WHERE id = ${packId}::uuid
      AND status = 'approved'
    LIMIT 1
  `;
  const authorityId = packs[0]?.authority_id;
  if (!authorityId) throw new RequestValidationError("Reply on a shared pack.");
  const saved = await insertMessage(db, context, {
    evidencePackId: packId,
    message: input.message,
    kind: "response",
    authorityId,
  });
  await db.$executeRaw`
    UPDATE commissioner_request
    SET status = 'answered'
    WHERE evidence_pack_id = ${packId}::uuid
      AND kind = 'request'
      AND status = 'open'
  `;
  return saved;
}

async function insertMessage(
  db: RequestDb,
  context: RequestContext,
  input: { evidencePackId: string; message: string; kind: "request" | "response"; authorityId: string },
): Promise<RequestMessage> {
  const packId = clean(input.evidencePackId);
  const message = input.message.trim();
  if (message.length < 1 || message.length > 2000) throw new RequestValidationError("Write a shorter message.");
  const id = randomUUID();
  const inserted = await db.$executeRaw`
    INSERT INTO commissioner_request (
      id, tenant_id, evidence_pack_id, authority_id, author_id, message, status, kind, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${packId}::uuid,
      ${input.authorityId}::uuid,
      ${context.userId}::uuid,
      ${message},
      ${input.kind === "request" ? "open" : "answered"},
      ${input.kind},
      ${context.userId}::uuid
    )
  `;
  if (Number(inserted) !== 1) throw new AccessDeniedError();
  const rows = await db.$queryRaw<Array<RequestSql>>`
    SELECT id::text, evidence_pack_id::text, kind, message, status, created_at
    FROM commissioner_request
    WHERE id = ${id}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  return mapRow(row);
}

type RequestSql = {
  id: string;
  evidence_pack_id: string;
  kind: string;
  message: string;
  status: string;
  created_at: Date;
};

function mapRow(row: RequestSql): RequestMessage {
  return {
    id: row.id,
    evidencePackId: row.evidence_pack_id,
    kind: row.kind === "response" ? "response" : "request",
    message: row.message,
    status: row.status === "answered" ? "answered" : "open",
    createdAt: row.created_at.toISOString(),
  };
}

function clean(value: string): string {
  const id = value.trim().toLowerCase();
  if (!uuidPattern.test(id)) throw new RequestValidationError("Choose a pack.");
  return id;
}
