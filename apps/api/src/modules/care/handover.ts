// T-032. FR-REC-7. Shift handover and sign-off. DECISION-21 house-level body.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys, getYoungPersonSummary } from "../child/public";
import { RecordBodyValidationError, validateBody } from "./validate-body";

export type HandoverChecks = {
  medicationCounted: boolean;
  keysHanded: boolean;
  pettyCash: boolean;
  sharpsLocked: boolean;
  doorAlarm: boolean;
  vehicleKeys: boolean;
};

export type HandoverRow = {
  id: string;
  ref: string;
  childId: string;
  preferredName: string;
  homeId: string;
  homeName: string;
  authorId: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  summary: string;
  fromShift: string | null;
  toShift: string | null;
  currentVersion: number;
};

export type HandoverDetail = HandoverRow & {
  body: Record<string, unknown>;
  checks: HandoverChecks;
  assembledNotes: readonly { id: string; type: string; preferredName: string; summary: string; occurredAt: string }[];
};

export type SaveHandoverInput = {
  homeId: string;
  childId?: string;
  occurredAt: string;
  summary: string;
  risks?: string;
  tasks?: string;
  fromShift?: string;
  toShift?: string;
  checks?: Partial<HandoverChecks>;
  notes?: string;
};

const staffRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);
const signRoles = new Set(["shift_lead", "registered_manager", "responsible_individual"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listHandovers(
  db: RequestDb,
  context: RequestContext,
): Promise<{ records: readonly HandoverRow[]; figures: { open: number; signedToday: number } }> {
  assertStaff(context);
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
      v.body
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN home AS h ON h.id = r.home_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.type = 'handover'
    ORDER BY r.occurred_at DESC, r.id
  `;
  const records = rows.map((row) => toRow(row, keys.dataKey));
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  return {
    records,
    figures: {
      open: records.filter((row) => row.status !== "signed").length,
      signedToday: records.filter(
        (row) => row.status === "signed" && Date.parse(row.occurredAt) >= startOfDay.getTime(),
      ).length,
    },
  };
}

export async function getHandover(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<HandoverDetail> {
  assertStaff(context);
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
      v.body
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN home AS h ON h.id = r.home_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.id = ${recordId.toLowerCase()}::uuid
      AND r.type = 'handover'
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  const base = toRow(row, keys.dataKey);
  const body = asBody(row.body);
  const assembledNotes = await assembleSignedNotes(db, keys.dataKey, base.homeId, base.occurredAt);
  return {
    ...base,
    body,
    checks: checksFrom(body),
    assembledNotes,
  };
}

export async function saveHandoverDraft(
  db: RequestDb,
  context: RequestContext,
  input: SaveHandoverInput,
  recordId?: string,
): Promise<HandoverDetail> {
  assertStaff(context);
  const body = buildBody(input);
  validateBody("handover", body);
  const occurredAt = parseOccurredAt(input.occurredAt);
  const childId = await resolveAnchorChild(db, context, input);

  if (recordId) {
    const existing = await getHandover(db, context, recordId);
    if (existing.status !== "draft") throw new RecordBodyValidationError("Only a draft can be edited.");
    await writeVersion(db, context, existing.id, existing.currentVersion + 1, body, "Draft update");
    await db.$executeRaw`
      UPDATE care_record
      SET occurred_at = ${occurredAt}::timestamptz,
          child_id = ${childId}::uuid,
          home_id = ${existing.homeId}::uuid,
          current_version = ${existing.currentVersion + 1},
          updated_at = now()
      WHERE id = ${existing.id}::uuid
        AND status = 'draft'
    `;
    return getHandover(db, context, existing.id);
  }

  const person = await getYoungPersonSummary(db, context, childId);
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
      'handover',
      'draft',
      ${occurredAt}::timestamptz,
      1,
      ${context.userId}::uuid
    )
  `;
  await writeVersion(db, context, id, 1, body, null);
  return getHandover(db, context, id);
}

export async function submitHandover(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  input?: Partial<SaveHandoverInput>,
): Promise<HandoverDetail> {
  assertStaff(context);
  const existing = await getHandover(db, context, recordId);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("A signed handover cannot be submitted again.");
  }
  const merged: SaveHandoverInput = {
    homeId: input?.homeId ?? existing.homeId,
    childId: input?.childId ?? existing.childId,
    occurredAt: input?.occurredAt ?? existing.occurredAt,
    summary: input?.summary ?? (typeof existing.body.summary === "string" ? existing.body.summary : ""),
    checks: input?.checks ?? existing.checks,
  };
  const risks = input?.risks ?? (typeof existing.body.risks === "string" ? existing.body.risks : undefined);
  const tasks = input?.tasks ?? (typeof existing.body.tasks === "string" ? existing.body.tasks : undefined);
  const fromShift =
    input?.fromShift ?? (typeof existing.body.from_shift === "string" ? existing.body.from_shift : undefined);
  const toShift =
    input?.toShift ?? (typeof existing.body.to_shift === "string" ? existing.body.to_shift : undefined);
  const notes = input?.notes ?? (typeof existing.body.notes === "string" ? existing.body.notes : undefined);
  if (risks !== undefined) merged.risks = risks;
  if (tasks !== undefined) merged.tasks = tasks;
  if (fromShift !== undefined) merged.fromShift = fromShift;
  if (toShift !== undefined) merged.toShift = toShift;
  if (notes !== undefined) merged.notes = notes;
  const body = buildBody(merged);
  validateBody("handover", body);
  const nextVersion = existing.currentVersion + 1;
  await writeVersion(db, context, existing.id, nextVersion, body, "Submitted for shift sign-off");
  await db.$executeRaw`
    UPDATE care_record
    SET status = 'submitted',
        occurred_at = ${parseOccurredAt(merged.occurredAt)}::timestamptz,
        current_version = ${nextVersion},
        updated_at = now()
    WHERE id = ${existing.id}::uuid
      AND status <> 'signed'
  `;
  return getHandover(db, context, existing.id);
}

export async function signHandover(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<HandoverDetail> {
  // FR-REC-7
  assertStaff(context);
  if (!signRoles.has(context.role)) {
    throw new RecordBodyValidationError("Only a shift lead or manager can sign off the shift.");
  }
  const existing = await getHandover(db, context, recordId);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("This handover is already signed.");
  }
  if (existing.status === "draft") {
    throw new RecordBodyValidationError("Submit the handover before signing.");
  }
  validateBody("handover", existing.body);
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
  return getHandover(db, context, existing.id);
}

async function resolveAnchorChild(
  db: RequestDb,
  context: RequestContext,
  input: SaveHandoverInput,
): Promise<string> {
  // DECISION-21
  if (input.childId && uuidPattern.test(input.childId)) {
    const person = await getYoungPersonSummary(db, context, input.childId);
    return person.id;
  }
  if (!uuidPattern.test(input.homeId)) throw new RecordBodyValidationError("Choose a home.");
  if (!context.homeIds.includes(input.homeId.toLowerCase()) && context.role !== "responsible_individual") {
    throw new AccessDeniedError();
  }
  const rows = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text
    FROM child
    WHERE home_id = ${input.homeId.toLowerCase()}::uuid
      AND left_at IS NULL
    ORDER BY admitted_at, id
    LIMIT 1
  `;
  const first = rows[0];
  if (!first) throw new RecordBodyValidationError("There is no current young person to anchor this handover.");
  return first.id;
}

async function assembleSignedNotes(
  db: RequestDb,
  dataKey: Buffer,
  homeId: string,
  occurredAt: string,
) {
  const day = new Date(occurredAt);
  const start = new Date(day);
  start.setHours(0, 0, 0, 0);
  const end = new Date(day);
  end.setHours(23, 59, 59, 999);
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      type: string;
      preferred_name_enc: Buffer;
      occurred_at: Date;
      body: unknown;
    }>
  >`
    SELECT
      r.id::text,
      r.type,
      c.preferred_name_enc,
      r.occurred_at,
      v.body
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.home_id = ${homeId}::uuid
      AND r.status = 'signed'
      AND r.type <> 'handover'
      AND r.occurred_at >= ${start.toISOString()}::timestamptz
      AND r.occurred_at <= ${end.toISOString()}::timestamptz
    ORDER BY r.occurred_at ASC
    LIMIT 40
  `;
  return rows.map((row) => {
    const body = asBody(row.body);
    const summary =
      (typeof body.what_happened === "string" && body.what_happened) ||
      (typeof body.summary === "string" && body.summary) ||
      (typeof body.child_words === "string" && body.child_words) ||
      "Signed record";
    return {
      id: row.id,
      type: row.type,
      preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), dataKey),
      summary: summary.trim().slice(0, 180),
      occurredAt: row.occurred_at.toISOString(),
    };
  });
}

function buildBody(input: SaveHandoverInput): Record<string, unknown> {
  const summary = input.summary.trim();
  if (!summary) throw new RecordBodyValidationError("Write the handover summary.");
  const body: Record<string, unknown> = {
    summary,
    medication_counted: Boolean(input.checks?.medicationCounted),
    keys_handed: Boolean(input.checks?.keysHanded),
    petty_cash: Boolean(input.checks?.pettyCash),
    sharps_locked: Boolean(input.checks?.sharpsLocked),
    door_alarm: Boolean(input.checks?.doorAlarm),
    vehicle_keys: Boolean(input.checks?.vehicleKeys),
  };
  if (input.risks?.trim()) body.risks = input.risks.trim();
  if (input.tasks?.trim()) body.tasks = input.tasks.trim();
  if (input.fromShift?.trim()) body.from_shift = input.fromShift.trim();
  if (input.toShift?.trim()) body.to_shift = input.toShift.trim();
  if (input.notes?.trim()) body.notes = input.notes.trim();
  return body;
}

function checksFrom(body: Record<string, unknown>): HandoverChecks {
  return {
    medicationCounted: Boolean(body.medication_counted),
    keysHanded: Boolean(body.keys_handed),
    pettyCash: Boolean(body.petty_cash),
    sharpsLocked: Boolean(body.sharps_locked),
    doorAlarm: Boolean(body.door_alarm),
    vehicleKeys: Boolean(body.vehicle_keys),
  };
}

function toRow(
  row: {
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
  },
  dataKey: Buffer,
): HandoverRow {
  const body = asBody(row.body);
  return {
    id: row.id,
    ref: shortRef(row.id),
    childId: row.child_id,
    preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), dataKey),
    homeId: row.home_id,
    homeName: row.home_name,
    authorId: row.author_id,
    status: row.status as HandoverRow["status"],
    occurredAt: row.occurred_at.toISOString(),
    summary:
      typeof body.summary === "string" && body.summary.trim()
        ? body.summary.trim().slice(0, 180)
        : "No summary yet.",
    fromShift: typeof body.from_shift === "string" ? body.from_shift : null,
    toShift: typeof body.to_shift === "string" ? body.to_shift : null,
    currentVersion: row.current_version,
  };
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

function asBody(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

function parseOccurredAt(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new RecordBodyValidationError("Enter a valid date and time.");
  return new Date(parsed).toISOString();
}

function shortRef(id: string): string {
  return `HO-${id.replace(/-/g, "").slice(-4).toUpperCase()}`;
}

function assertStaff(context: RequestContext) {
  if (!staffRoles.has(context.role)) throw new AccessDeniedError();
}
