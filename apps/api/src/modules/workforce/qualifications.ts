// T-054. FR-LMS-6 / FR-WF-2. DECISION-13.
// Level 3 within 24 months and Level 5 within 36 months, stored as editable
// framework data with verified = false until the regulations are checked.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import {
  QualificationFileError,
  readQualificationEvidence,
  storeQualificationEvidence,
} from "./qualification-files";

export type QualificationRecord = {
  id: string;
  staffId: string;
  type: string;
  status: string;
  dueBy: string | null;
  achievedAt: string | null;
  hasEvidence: boolean;
};

export type QualificationTimescale = {
  type: "L3" | "L5";
  withinMonths: number;
  regulationCode: string;
  title: string;
  verified: boolean;
};

export type RecordQualificationInput = {
  staffId: string;
  type: string;
  achievedAt?: string | null;
};

const managerRoles = new Set(["registered_manager", "responsible_individual"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const qualificationTypes = new Set(["L3", "L5", "other"]);

// DECISION-13. From 00b. Marked unverified in doc 05 until legal review.
export const defaultQualificationTimescales: readonly {
  type: "L3" | "L5";
  withinMonths: number;
  regulationCode: string;
  title: string;
}[] = [
  {
    type: "L3",
    withinMonths: 24,
    regulationCode: "CHR-2015-32",
    title: "Level 3 Diploma for Residential Childcare",
  },
  {
    type: "L5",
    withinMonths: 36,
    regulationCode: "CHR-2015-28",
    title: "Level 5 Diploma for residential managers",
  },
];

export class QualificationValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QualificationValidationError";
  }
}

export async function listQualificationTimescales(
  db: RequestDb,
  context: RequestContext,
): Promise<QualificationTimescale[]> {
  assertManager(context);
  await ensureDefaultTimescales(db, context);
  return readTimescales(db);
}

export async function updateQualificationTimescale(
  db: RequestDb,
  context: RequestContext,
  input: { type: string; withinMonths: number },
): Promise<QualificationTimescale> {
  assertManager(context);
  if (input.type !== "L3" && input.type !== "L5") {
    throw new QualificationValidationError("Choose Level 3 or Level 5.");
  }
  if (!Number.isInteger(input.withinMonths) || input.withinMonths < 1 || input.withinMonths > 120) {
    throw new QualificationValidationError("Enter a timescale between 1 and 120 months.");
  }
  await ensureDefaultTimescales(db, context);
  const rows = await db.$queryRaw<TimescaleSql[]>`
    UPDATE qualification_timescale
    SET within_months = ${input.withinMonths}
    WHERE qualification_type = ${input.type}
    RETURNING qualification_type, within_months, regulation_code, title, verified
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  return mapTimescale(row);
}

export async function listQualifications(
  db: RequestDb,
  context: RequestContext,
  staffIds: readonly string[],
): Promise<QualificationRecord[]> {
  assertManager(context);
  const ids = staffIds.filter((id) => uuidPattern.test(id));
  if (ids.length === 0) return [];
  const rows = await db.$queryRaw<QualificationSql[]>`
    SELECT
      id::text,
      staff_id::text,
      type,
      status,
      due_by,
      achieved_at,
      evidence_file
    FROM qualification
    WHERE staff_id = ANY(${ids}::uuid[])
    ORDER BY due_by NULLS LAST, type, id
  `;
  return rows.map(mapQualification);
}

export async function recordExternalQualification(
  db: RequestDb,
  context: RequestContext,
  input: RecordQualificationInput,
): Promise<QualificationRecord> {
  assertManager(context);
  if (!uuidPattern.test(input.staffId))
    throw new QualificationValidationError("Choose a member of staff.");
  if (!qualificationTypes.has(input.type)) {
    throw new QualificationValidationError("Choose Level 3, Level 5 or other.");
  }
  const achievedAt = normaliseDate(input.achievedAt);
  const staff = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text FROM staff_member WHERE id = ${input.staffId.toLowerCase()}::uuid LIMIT 1
  `;
  if (!staff[0]) throw new AccessDeniedError();

  let withinMonths: number | null = null;
  if (input.type === "L3" || input.type === "L5") {
    await ensureDefaultTimescales(db, context);
    const scale = (await readTimescales(db)).find((item) => item.type === input.type);
    withinMonths = scale?.withinMonths ?? (input.type === "L3" ? 24 : 36);
  }

  const status = achievedAt ? "achieved" : "required";
  const existing = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text
    FROM qualification
    WHERE staff_id = ${input.staffId.toLowerCase()}::uuid
      AND type = ${input.type}
    LIMIT 1
  `;
  const id = existing[0]?.id ?? randomUUID();
  if (existing[0]) {
    await db.$executeRaw`
      UPDATE qualification
      SET
        status = ${status},
        achieved_at = ${achievedAt}::date,
        due_by = CASE
          WHEN ${withinMonths}::int IS NULL THEN due_by
          ELSE (
            SELECT (start_date + (${withinMonths}::int * interval '1 month'))::date
            FROM staff_member
            WHERE id = ${input.staffId.toLowerCase()}::uuid
          )
        END
      WHERE id = ${id}::uuid
    `;
  } else {
    await db.$executeRaw`
      INSERT INTO qualification (
        id, tenant_id, staff_id, type, status, due_by, achieved_at, created_by
      )
      SELECT
        ${id}::uuid,
        ${context.tenantId}::uuid,
        sm.id,
        ${input.type},
        ${status},
        CASE
          WHEN ${withinMonths}::int IS NULL THEN NULL
          ELSE (sm.start_date + (${withinMonths}::int * interval '1 month'))::date
        END,
        ${achievedAt}::date,
        ${context.userId}::uuid
      FROM staff_member AS sm
      WHERE sm.id = ${input.staffId.toLowerCase()}::uuid
    `;
  }

  const saved = await db.$queryRaw<QualificationSql[]>`
    SELECT id::text, staff_id::text, type, status, due_by, achieved_at, evidence_file
    FROM qualification
    WHERE id = ${id}::uuid
    LIMIT 1
  `;
  const row = saved[0];
  if (!row) throw new AccessDeniedError();
  return mapQualification(row);
}

export async function attachQualificationEvidence(
  db: RequestDb,
  context: RequestContext,
  qualificationId: string,
  file: { contentType: string; bytes: Uint8Array },
): Promise<QualificationRecord> {
  assertManager(context);
  if (!uuidPattern.test(qualificationId)) throw new AccessDeniedError();
  const current = await db.$queryRaw<QualificationSql[]>`
    SELECT id::text, staff_id::text, type, status, due_by, achieved_at, evidence_file
    FROM qualification
    WHERE id = ${qualificationId.toLowerCase()}::uuid
    LIMIT 1
  `;
  if (!current[0]) throw new AccessDeniedError();
  let relative: string;
  try {
    relative = await storeQualificationEvidence({
      tenantId: context.tenantId,
      qualificationId: qualificationId.toLowerCase(),
      contentType: file.contentType,
      bytes: file.bytes,
    });
  } catch (error) {
    if (error instanceof QualificationFileError)
      throw new QualificationValidationError(error.message);
    throw error;
  }
  await db.$executeRaw`
    UPDATE qualification
    SET evidence_file = ${relative}
    WHERE id = ${qualificationId.toLowerCase()}::uuid
  `;
  const saved = await db.$queryRaw<QualificationSql[]>`
    SELECT id::text, staff_id::text, type, status, due_by, achieved_at, evidence_file
    FROM qualification
    WHERE id = ${qualificationId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const row = saved[0];
  if (!row) throw new AccessDeniedError();
  return mapQualification(row);
}

export async function openQualificationEvidence(
  db: RequestDb,
  context: RequestContext,
  qualificationId: string,
): Promise<{ bytes: Buffer; contentType: string; downloadName: string }> {
  assertManager(context);
  if (!uuidPattern.test(qualificationId)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<Array<{ evidence_file: string | null }>>`
    SELECT evidence_file
    FROM qualification
    WHERE id = ${qualificationId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const relative = rows[0]?.evidence_file;
  if (!relative) throw new AccessDeniedError();
  const file = await readQualificationEvidence(relative);
  if (!file) throw new AccessDeniedError();
  return file;
}

async function ensureDefaultTimescales(db: RequestDb, context: RequestContext): Promise<void> {
  for (const item of defaultQualificationTimescales) {
    const id = randomUUID();
    await db.$executeRaw`
      INSERT INTO qualification_timescale (
        id, tenant_id, qualification_type, within_months, regulation_code, title, verified, created_by
      )
      SELECT
        ${id}::uuid,
        ${context.tenantId}::uuid,
        ${item.type},
        ${item.withinMonths},
        ${item.regulationCode},
        ${item.title},
        false,
        ${context.userId}::uuid
      WHERE NOT EXISTS (
        SELECT 1 FROM qualification_timescale WHERE qualification_type = ${item.type}
      )
    `;
  }
}

async function readTimescales(db: RequestDb): Promise<QualificationTimescale[]> {
  const rows = await db.$queryRaw<TimescaleSql[]>`
    SELECT qualification_type, within_months, regulation_code, title, verified
    FROM qualification_timescale
    ORDER BY qualification_type
  `;
  return rows.map(mapTimescale);
}

type QualificationSql = {
  id: string;
  staff_id: string;
  type: string;
  status: string;
  due_by: Date | string | null;
  achieved_at: Date | string | null;
  evidence_file: string | null;
};

type TimescaleSql = {
  qualification_type: string;
  within_months: number;
  regulation_code: string;
  title: string;
  verified: boolean;
};

function mapQualification(row: QualificationSql): QualificationRecord {
  return {
    id: row.id,
    staffId: row.staff_id,
    type: row.type,
    status: row.status,
    dueBy: row.due_by ? dateOnly(row.due_by) : null,
    achievedAt: row.achieved_at ? dateOnly(row.achieved_at) : null,
    hasEvidence: Boolean(row.evidence_file),
  };
}

function mapTimescale(row: TimescaleSql): QualificationTimescale {
  const type = row.qualification_type === "L5" ? "L5" : "L3";
  return {
    type,
    withinMonths: row.within_months,
    regulationCode: row.regulation_code,
    title: row.title,
    verified: row.verified,
  };
}

function normaliseDate(value: string | null | undefined): string | null {
  if (value === undefined || value === null || value.trim() === "") return null;
  if (!datePattern.test(value)) {
    throw new QualificationValidationError("Enter the achieved date as a calendar date.");
  }
  return value;
}

function dateOnly(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function assertManager(context: RequestContext) {
  if (!managerRoles.has(context.role)) throw new AccessDeniedError();
}
