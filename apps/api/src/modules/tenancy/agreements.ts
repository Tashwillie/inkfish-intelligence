// T-082. FR-COM-4.
// The product stores a signature date and a short reference. The agreement text stays outside it.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "./access";
import type { RequestContext, RequestDb } from "./request-context";

const writers = new Set(["registered_manager", "responsible_individual", "tenant_admin"]);
const readers = new Set([...writers, "commissioner"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export class AgreementValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AgreementValidationError";
  }
}

export type AgreementView = {
  id: string;
  authorityId: string;
  signedAt: string | null;
  expiresAt: string | null;
  reference: string | null;
  access: "open" | "closed";
};

export function agreementGate(input: { signedAt: string | null; expiresAt: string | null }, now = new Date()): "open" | "closed" {
  if (!input.signedAt) return "closed";
  if (input.expiresAt && new Date(input.expiresAt).getTime() <= now.getTime()) return "closed";
  return "open";
}

export async function listAgreements(db: RequestDb, context: RequestContext): Promise<AgreementView[]> {
  if (!readers.has(context.role)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<Array<AgreementSql>>`
    SELECT id::text, authority_id::text, signed_at, expires_at, document
    FROM data_sharing_agreement
    ORDER BY created_at DESC
  `;
  return rows.map((row) => toView(row));
}

export async function recordAgreement(
  db: RequestDb,
  context: RequestContext,
  input: { authorityId: string; signedOn: string; expiresOn?: string | null; reference?: string | null },
): Promise<AgreementView> {
  if (!writers.has(context.role)) throw new AccessDeniedError();
  const authorityId = input.authorityId.trim().toLowerCase();
  if (!uuidPattern.test(authorityId)) throw new AgreementValidationError("Choose an authority.");
  if (!datePattern.test(input.signedOn)) throw new AgreementValidationError("Choose the date it was signed.");
  const reference = (input.reference ?? "").trim();
  if (reference.length > 80) {
    throw new AgreementValidationError("Use a short reference. The agreement text stays outside the product.");
  }
  const expiresOn = input.expiresOn?.trim() ?? "";
  if (expiresOn && !datePattern.test(expiresOn)) throw new AgreementValidationError("Choose an expiry date.");
  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO data_sharing_agreement (
      id, tenant_id, authority_id, signed_at, expires_at, document, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${authorityId}::uuid,
      ${input.signedOn}::date,
      ${expiresOn || null}::date,
      ${reference || null},
      ${context.userId}::uuid
    )
  `;
  const rows = await db.$queryRaw<Array<AgreementSql>>`
    SELECT id::text, authority_id::text, signed_at, expires_at, document
    FROM data_sharing_agreement
    WHERE id = ${id}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  return toView(row);
}

type AgreementSql = {
  id: string;
  authority_id: string;
  signed_at: Date | null;
  expires_at: Date | null;
  document: string | null;
};

function toView(row: AgreementSql): AgreementView {
  const signedAt = row.signed_at ? row.signed_at.toISOString() : null;
  const expiresAt = row.expires_at ? row.expires_at.toISOString() : null;
  return {
    id: row.id,
    authorityId: row.authority_id,
    signedAt,
    expiresAt,
    reference: row.document,
    access: agreementGate({ signedAt, expiresAt }),
  };
}
