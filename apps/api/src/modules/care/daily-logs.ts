// T-025. FR-REC-1, FR-REC-2, FR-REC-6.
// Daily logs: list, draft, Quality Standard tags before submit, sign-off.
// Day view assembles each child's day from signed records.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys, getYoungPersonSummary } from "../child/public";
import { qualityStandardPack, runOnSave } from "../compliance/public";
import { RecordBodyValidationError, validateBody } from "./validate-body";
import { isStandardCode, type StandardCode } from "./record-types";

export type DailyLogRow = {
  id: string;
  childId: string;
  preferredName: string;
  homeId: string;
  homeName: string;
  authorId: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  standards: readonly string[];
  summary: string;
  currentVersion: number;
};

export type DayAssemblyEntry = {
  childId: string;
  preferredName: string;
  records: readonly {
    id: string;
    type: string;
    occurredAt: string;
    summary: string;
    standards: readonly string[];
  }[];
};

export type DailyLogsList = {
  logs: readonly DailyLogRow[];
  day: readonly DayAssemblyEntry[];
  standards: readonly { code: string; title: string }[];
};

export type DailyLogDetail = {
  id: string;
  childId: string;
  preferredName: string;
  homeId: string;
  homeName: string;
  authorId: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  standards: readonly string[];
  body: Record<string, unknown>;
  currentVersion: number;
};

export type DailyLogsFilter = {
  status?: "all" | "draft" | "submitted" | "signed" | "awaiting";
  homeId?: string;
  mine?: boolean;
  date?: string;
};

export type SaveDailyLogInput = {
  childId: string;
  occurredAt: string;
  whatHappened: string;
  childWords?: string;
  staffPresent?: string;
  notes?: string;
  standards: readonly string[];
};

const careRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);

const signRoles = new Set(["shift_lead", "registered_manager", "responsible_individual"]);

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function qualityStandardOptions() {
  return qualityStandardPack.map((item) => ({ code: item.code, title: item.title }));
}

export async function listDailyLogs(
  db: RequestDb,
  context: RequestContext,
  filter: DailyLogsFilter = {},
): Promise<DailyLogsList> {
  assertCareAccess(context);
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const homeId =
    filter.homeId && uuidPattern.test(filter.homeId) ? filter.homeId.toLowerCase() : null;
  const date = filter.date && /^\d{4}-\d{2}-\d{2}$/.test(filter.date) ? filter.date : null;
  const status = filter.status ?? "all";
  const mine = filter.mine === true;

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      child_id: string;
      preferred_name_enc: Buffer;
      home_id: string;
      home_name: string;
      author_id: string;
      status: string;
      occurred_at: Date;
      current_version: number;
      body: unknown;
      standards: string[] | null;
    }>
  >`
    SELECT
      r.id::text,
      r.child_id::text,
      c.preferred_name_enc,
      r.home_id::text,
      h.name AS home_name,
      r.author_id::text,
      r.status,
      r.occurred_at,
      r.current_version,
      v.body,
      COALESCE(
        (
          SELECT array_agg(rs.standard_code ORDER BY rs.standard_code)
          FROM record_standard AS rs
          WHERE rs.record_id = r.id
        ),
        ARRAY[]::text[]
      ) AS standards
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN home AS h ON h.id = r.home_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.type = 'daily_log'
      AND (${homeId}::text IS NULL OR r.home_id = ${homeId}::uuid)
      AND (${mine}::boolean = false OR r.author_id = ${context.userId}::uuid)
      AND (
        ${status}::text = 'all'
        OR (${status}::text = 'awaiting' AND r.status = 'submitted')
        OR r.status = ${status}
      )
      AND (
        ${date}::text IS NULL
        OR (r.occurred_at AT TIME ZONE 'Europe/London')::date = ${date}::date
      )
    ORDER BY r.occurred_at DESC, r.id
  `;

  const day = date ? await assembleDay(db, keys.dataKey, homeId, date) : [];

  return {
    logs: rows.map((row) => ({
      id: row.id,
      childId: row.child_id,
      preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), keys.dataKey),
      homeId: row.home_id,
      homeName: row.home_name,
      authorId: row.author_id,
      status: row.status as DailyLogRow["status"],
      occurredAt: row.occurred_at.toISOString(),
      standards: row.standards ?? [],
      summary: summaryFromBody(row.body),
      currentVersion: row.current_version,
    })),
    day,
    standards: qualityStandardOptions(),
  };
}

export async function getDailyLog(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<DailyLogDetail> {
  assertCareAccess(context);
  if (!uuidPattern.test(recordId)) throw new AccessDeniedError();
  const keys = await ensureTenantFieldKeys(db, context.tenantId);

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      child_id: string;
      preferred_name_enc: Buffer;
      home_id: string;
      home_name: string;
      author_id: string;
      status: string;
      occurred_at: Date;
      current_version: number;
      body: unknown;
      standards: string[] | null;
    }>
  >`
    SELECT
      r.id::text,
      r.child_id::text,
      c.preferred_name_enc,
      r.home_id::text,
      h.name AS home_name,
      r.author_id::text,
      r.status,
      r.occurred_at,
      r.current_version,
      v.body,
      COALESCE(
        (
          SELECT array_agg(rs.standard_code ORDER BY rs.standard_code)
          FROM record_standard AS rs
          WHERE rs.record_id = r.id
        ),
        ARRAY[]::text[]
      ) AS standards
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN home AS h ON h.id = r.home_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.id = ${recordId.toLowerCase()}::uuid
      AND r.type = 'daily_log'
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();

  return {
    id: row.id,
    childId: row.child_id,
    preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), keys.dataKey),
    homeId: row.home_id,
    homeName: row.home_name,
    authorId: row.author_id,
    status: row.status as DailyLogDetail["status"],
    occurredAt: row.occurred_at.toISOString(),
    standards: row.standards ?? [],
    body: asBody(row.body),
    currentVersion: row.current_version,
  };
}

export async function saveDailyLogDraft(
  db: RequestDb,
  context: RequestContext,
  input: SaveDailyLogInput,
  recordId?: string,
): Promise<DailyLogDetail> {
  assertCareAccess(context);
  const body = buildBody(input);
  const standards = parseStandards(input.standards);
  const occurredAt = parseOccurredAt(input.occurredAt);
  const person = await getYoungPersonSummary(db, context, input.childId);

  if (recordId) {
    const existing = await getDailyLog(db, context, recordId);
    if (existing.status !== "draft")
      throw new RecordBodyValidationError("Only a draft can be edited.");
    if (existing.authorId !== context.userId && context.role === "residential_support_worker") {
      throw new AccessDeniedError();
    }
    await replaceStandards(db, context, existing.id, standards);
    await writeVersion(db, context, existing.id, existing.currentVersion + 1, body, "Draft update");
    await db.$executeRaw`
      UPDATE care_record
      SET occurred_at = ${occurredAt}::timestamptz,
          child_id = ${person.id}::uuid,
          home_id = ${person.homeId}::uuid,
          current_version = ${existing.currentVersion + 1},
          updated_at = now()
      WHERE id = ${existing.id}::uuid
        AND status = 'draft'
    `;
    return getDailyLog(db, context, existing.id);
  }

  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO care_record (
      id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${person.id}::uuid,
      ${person.homeId}::uuid,
      ${context.userId}::uuid,
      'daily_log',
      'draft',
      ${occurredAt}::timestamptz,
      1,
      ${context.userId}::uuid
    )
  `;
  await writeVersion(db, context, id, 1, body, null);
  await replaceStandards(db, context, id, standards);
  return getDailyLog(db, context, id);
}

export async function submitDailyLog(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  input?: Partial<SaveDailyLogInput>,
): Promise<DailyLogDetail> {
  assertCareAccess(context);
  const existing = await getDailyLog(db, context, recordId);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("A signed log cannot be submitted again.");
  }
  if (existing.authorId !== context.userId && context.role === "residential_support_worker") {
    throw new AccessDeniedError();
  }

  const merged: SaveDailyLogInput = {
    childId: input?.childId ?? existing.childId,
    occurredAt: input?.occurredAt ?? existing.occurredAt,
    whatHappened:
      input?.whatHappened ??
      (typeof existing.body.what_happened === "string" ? existing.body.what_happened : ""),
    standards: input?.standards ?? existing.standards,
  };
  const childWords =
    input?.childWords ??
    (typeof existing.body.child_words === "string" ? existing.body.child_words : undefined);
  const staffPresent =
    input?.staffPresent ??
    (typeof existing.body.staff_present === "string" ? existing.body.staff_present : undefined);
  const notes =
    input?.notes ?? (typeof existing.body.notes === "string" ? existing.body.notes : undefined);
  if (childWords !== undefined) merged.childWords = childWords;
  if (staffPresent !== undefined) merged.staffPresent = staffPresent;
  if (notes !== undefined) merged.notes = notes;

  const body = buildBody(merged);
  const standards = parseStandards(merged.standards);
  if (standards.length === 0) {
    throw new RecordBodyValidationError("Tag at least one Quality Standard before you submit.");
  }

  const person = await getYoungPersonSummary(db, context, merged.childId);
  const occurredAt = parseOccurredAt(merged.occurredAt);
  const nextVersion = existing.currentVersion + 1;
  await replaceStandards(db, context, existing.id, standards);
  await writeVersion(db, context, existing.id, nextVersion, body, "Submitted for sign-off");
  await db.$executeRaw`
    UPDATE care_record
    SET status = 'submitted',
        occurred_at = ${occurredAt}::timestamptz,
        child_id = ${person.id}::uuid,
        home_id = ${person.homeId}::uuid,
        current_version = ${nextVersion},
        updated_at = now()
    WHERE id = ${existing.id}::uuid
      AND status IN ('draft', 'submitted')
  `;
  return getDailyLog(db, context, existing.id);
}

export async function signDailyLog(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<DailyLogDetail> {
  assertCareAccess(context);
  if (!signRoles.has(context.role)) throw new AccessDeniedError();
  const existing = await getDailyLog(db, context, recordId);
  if (existing.status !== "submitted") {
    throw new RecordBodyValidationError("Only a submitted log can be signed.");
  }
  if (existing.standards.length === 0) {
    throw new RecordBodyValidationError("A log needs a Quality Standard tag before sign-off.");
  }
  const signedAt = new Date().toISOString();
  await db.$executeRaw`
    UPDATE care_record
    SET status = 'signed',
        signed_at = ${signedAt}::timestamptz,
        signed_by = ${context.userId}::uuid,
        updated_at = now()
    WHERE id = ${existing.id}::uuid
      AND status = 'submitted'
  `;
  // T-062. FR-CMP-2. On-save check for this signed log. Same transaction.
  await runOnSave(db, context, {
    recordType: "daily_log",
    childId: existing.childId,
    homeId: existing.homeId,
    occurredAt: existing.occurredAt,
  });
  return getDailyLog(db, context, existing.id);
}

async function assembleDay(
  db: RequestDb,
  dataKey: Buffer,
  homeId: string | null,
  date: string,
): Promise<DayAssemblyEntry[]> {
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      child_id: string;
      preferred_name_enc: Buffer;
      type: string;
      occurred_at: Date;
      body: unknown;
      standards: string[] | null;
    }>
  >`
    SELECT
      r.id::text,
      r.child_id::text,
      c.preferred_name_enc,
      r.type,
      r.occurred_at,
      v.body,
      COALESCE(
        (
          SELECT array_agg(rs.standard_code ORDER BY rs.standard_code)
          FROM record_standard AS rs
          WHERE rs.record_id = r.id
        ),
        ARRAY[]::text[]
      ) AS standards
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = r.current_version
    WHERE r.status = 'signed'
      AND (${homeId}::text IS NULL OR r.home_id = ${homeId}::uuid)
      AND (r.occurred_at AT TIME ZONE 'Europe/London')::date = ${date}::date
    ORDER BY c.pseudonymous_id, r.occurred_at, r.id
  `;

  const byChild = new Map<string, DayAssemblyEntry>();
  for (const row of rows) {
    const name = decryptUtf8(Buffer.from(row.preferred_name_enc), dataKey);
    const current = byChild.get(row.child_id) ?? {
      childId: row.child_id,
      preferredName: name,
      records: [],
    };
    current.records = [
      ...current.records,
      {
        id: row.id,
        type: row.type,
        occurredAt: row.occurred_at.toISOString(),
        summary: summaryFromBody(row.body, row.type),
        standards: row.standards ?? [],
      },
    ];
    byChild.set(row.child_id, current);
  }
  return [...byChild.values()];
}

async function writeVersion(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  version: number,
  body: Record<string, unknown>,
  reason: string | null,
) {
  await db.$executeRaw`
    INSERT INTO record_version (id, tenant_id, record_id, version, body, reason, created_by)
    VALUES (
      ${randomUUID()}::uuid,
      ${context.tenantId}::uuid,
      ${recordId}::uuid,
      ${version},
      ${JSON.stringify(body)}::jsonb,
      ${reason},
      ${context.userId}::uuid
    )
  `;
}

async function replaceStandards(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  standards: readonly StandardCode[],
) {
  await db.$executeRaw`DELETE FROM record_standard WHERE record_id = ${recordId}::uuid`;
  for (const code of standards) {
    await db.$executeRaw`
      INSERT INTO record_standard (id, tenant_id, record_id, standard_code, created_by)
      VALUES (
        ${randomUUID()}::uuid,
        ${context.tenantId}::uuid,
        ${recordId}::uuid,
        ${code},
        ${context.userId}::uuid
      )
    `;
  }
}

function buildBody(input: SaveDailyLogInput): Record<string, unknown> {
  const body: Record<string, unknown> = {
    what_happened: input.whatHappened.trim(),
  };
  if (input.childWords?.trim()) body.child_words = input.childWords.trim();
  if (input.staffPresent?.trim()) body.staff_present = input.staffPresent.trim();
  if (input.notes?.trim()) body.notes = input.notes.trim();
  return validateBody("daily_log", body);
}

function parseStandards(values: readonly string[]): StandardCode[] {
  const unique = [...new Set(values.map((value) => value.trim().toUpperCase()))];
  const codes: StandardCode[] = [];
  for (const value of unique) {
    if (!isStandardCode(value)) {
      throw new RecordBodyValidationError(`Unknown Quality Standard: ${value}.`);
    }
    codes.push(value);
  }
  return codes;
}

function parseOccurredAt(value: string): string {
  const time = Date.parse(value);
  if (Number.isNaN(time)) throw new RecordBodyValidationError("Enter a valid date and time.");
  return new Date(time).toISOString();
}

function summaryFromBody(body: unknown, type = "daily_log"): string {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return type.replaceAll("_", " ");
  }
  const record = body as Record<string, unknown>;
  for (const key of ["what_happened", "summary", "child_words", "medication_name"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim().length > 0) return value.trim();
  }
  return type.replaceAll("_", " ");
}

function asBody(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return {};
  return body as Record<string, unknown>;
}

function assertCareAccess(context: RequestContext) {
  if (!careRoles.has(context.role)) throw new AccessDeniedError();
}
