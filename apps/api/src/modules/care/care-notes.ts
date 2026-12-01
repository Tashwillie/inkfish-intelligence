// T-030. FR-REC-1.
// Health, education, key work, family time and voice of the child care notes.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys, getYoungPersonSummary } from "../child/public";
import { RecordBodyValidationError, validateBody } from "./validate-body";
import type { RecordType } from "./record-types";

export const HEALTH_EDUCATION_TYPES = ["health", "education"] as const;
export const KEY_WORK_TYPES = ["key_work", "family_time", "voice_of_child"] as const;

export type HealthEducationType = (typeof HEALTH_EDUCATION_TYPES)[number];
export type KeyWorkType = (typeof KEY_WORK_TYPES)[number];
export type CareNoteType = HealthEducationType | KeyWorkType;

export type CareNoteRow = {
  id: string;
  ref: string;
  childId: string;
  preferredName: string;
  homeId: string;
  homeName: string;
  authorId: string;
  type: CareNoteType;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  summary: string;
  currentVersion: number;
  childWords: string | null;
  detail: string | null;
};

export type CareNoteDetail = CareNoteRow & {
  body: Record<string, unknown>;
};

export type CareNotesFilter = {
  tab?: string;
  homeId?: string;
};

export type CareNotesList = {
  records: readonly CareNoteRow[];
  figures: {
    open: number;
    thisMonth: number;
    health: number;
    education: number;
    keyWork: number;
    familyTime: number;
    voice: number;
  };
  voices: readonly { id: string; preferredName: string; type: CareNoteType; words: string; occurredAt: string }[];
};

export type SaveCareNoteInput = {
  type: CareNoteType;
  childId: string;
  occurredAt: string;
  whatHappened?: string;
  childWords?: string;
  goals?: string;
  setting?: string;
  attendance?: "present" | "absent" | "late" | "not_applicable";
  appointmentType?: string;
  outcome?: string;
  whoWith?: string;
  location?: string;
  context?: string;
  notes?: string;
};

const careRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);

const signRoles = new Set(["shift_lead", "registered_manager", "responsible_individual"]);

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const healthSet = new Set<string>(HEALTH_EDUCATION_TYPES);
const keyWorkSet = new Set<string>(KEY_WORK_TYPES);

export async function listHealthEducation(
  db: RequestDb,
  context: RequestContext,
  filter: CareNotesFilter = {},
): Promise<CareNotesList> {
  return listNotes(db, context, HEALTH_EDUCATION_TYPES, filter);
}

export async function listKeyWorkNotes(
  db: RequestDb,
  context: RequestContext,
  filter: CareNotesFilter = {},
): Promise<CareNotesList> {
  return listNotes(db, context, KEY_WORK_TYPES, filter);
}

export async function getHealthEducationNote(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<CareNoteDetail> {
  return getNote(db, context, recordId, HEALTH_EDUCATION_TYPES);
}

export async function getKeyWorkNote(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<CareNoteDetail> {
  return getNote(db, context, recordId, KEY_WORK_TYPES);
}

export async function saveHealthEducationDraft(
  db: RequestDb,
  context: RequestContext,
  input: SaveCareNoteInput,
  recordId?: string,
): Promise<CareNoteDetail> {
  assertTypeIn(input.type, healthSet);
  return saveDraft(db, context, input, HEALTH_EDUCATION_TYPES, recordId);
}

export async function saveKeyWorkDraft(
  db: RequestDb,
  context: RequestContext,
  input: SaveCareNoteInput,
  recordId?: string,
): Promise<CareNoteDetail> {
  assertTypeIn(input.type, keyWorkSet);
  return saveDraft(db, context, input, KEY_WORK_TYPES, recordId);
}

export async function submitHealthEducation(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  input?: Partial<SaveCareNoteInput>,
): Promise<CareNoteDetail> {
  return submitNote(db, context, recordId, HEALTH_EDUCATION_TYPES, input);
}

export async function submitKeyWorkNote(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  input?: Partial<SaveCareNoteInput>,
): Promise<CareNoteDetail> {
  return submitNote(db, context, recordId, KEY_WORK_TYPES, input);
}

export async function signHealthEducation(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<CareNoteDetail> {
  return signNote(db, context, recordId, HEALTH_EDUCATION_TYPES);
}

export async function signKeyWorkNote(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<CareNoteDetail> {
  return signNote(db, context, recordId, KEY_WORK_TYPES);
}

async function listNotes(
  db: RequestDb,
  context: RequestContext,
  allowed: readonly CareNoteType[],
  filter: CareNotesFilter,
): Promise<CareNotesList> {
  assertCareAccess(context);
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const homeId = filter.homeId && uuidPattern.test(filter.homeId) ? filter.homeId.toLowerCase() : null;
  const tab = filter.tab ?? "all";
  const typeFilter = tabType(tab, allowed);
  const family = allowed[0] === "health" ? "health" : "key";

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      child_id: string;
      preferred_name_enc: Buffer;
      home_id: string;
      home_name: string;
      author_id: string;
      type: string;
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
      r.type,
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
    WHERE (
        (${family}::text = 'health' AND r.type IN ('health', 'education'))
        OR (${family}::text = 'key' AND r.type IN ('key_work', 'family_time', 'voice_of_child'))
      )
      AND (${homeId}::text IS NULL OR r.home_id = ${homeId}::uuid)
      AND (
        ${typeFilter}::text IS NULL
        OR r.type = ${typeFilter}::text
        OR (${typeFilter}::text = 'open' AND r.status <> 'signed')
        OR (${typeFilter}::text = 'voice' AND (
          r.type = 'voice_of_child'
          OR COALESCE(v.body->>'child_words', '') <> ''
        ))
      )
    ORDER BY r.occurred_at DESC, r.id
  `;

  const records = rows.map((row) => toRow(row, keys.dataKey));
  const voices = records
    .filter((row) => row.childWords)
    .slice(0, 12)
    .map((row) => ({
      id: row.id,
      preferredName: row.preferredName,
      type: row.type,
      words: row.childWords!,
      occurredAt: row.occurredAt,
    }));

  return { records, figures: figuresFrom(records), voices };
}

async function getNote(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  allowed: readonly CareNoteType[],
): Promise<CareNoteDetail> {
  assertCareAccess(context);
  if (!uuidPattern.test(recordId)) throw new AccessDeniedError();
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const family = allowed[0] === "health" ? "health" : "key";
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      child_id: string;
      preferred_name_enc: Buffer;
      home_id: string;
      home_name: string;
      author_id: string;
      type: string;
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
      r.type,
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
      AND (
        (${family}::text = 'health' AND r.type IN ('health', 'education'))
        OR (${family}::text = 'key' AND r.type IN ('key_work', 'family_time', 'voice_of_child'))
      )
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  const base = toRow(row, keys.dataKey);
  return { ...base, body: asBody(row.body) };
}

async function saveDraft(
  db: RequestDb,
  context: RequestContext,
  input: SaveCareNoteInput,
  allowed: readonly CareNoteType[],
  recordId?: string,
): Promise<CareNoteDetail> {
  assertCareAccess(context);
  const type = parseType(input.type, allowed);
  const body = buildBody(type, input);
  validateBody(type, body);
  const occurredAt = parseOccurredAt(input.occurredAt);
  const person = await getYoungPersonSummary(db, context, input.childId);

  if (recordId) {
    const existing = await getNote(db, context, recordId, allowed);
    if (existing.status !== "draft") throw new RecordBodyValidationError("Only a draft can be edited.");
    if (existing.authorId !== context.userId && context.role === "residential_support_worker") {
      throw new AccessDeniedError();
    }
    if (existing.type !== type) {
      throw new RecordBodyValidationError("The record type cannot change after create.");
    }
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
    return getNote(db, context, existing.id, allowed);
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
      ${type},
      'draft',
      ${occurredAt}::timestamptz,
      1,
      ${context.userId}::uuid
    )
  `;
  await writeVersion(db, context, id, 1, body, null);
  return getNote(db, context, id, allowed);
}

async function submitNote(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  allowed: readonly CareNoteType[],
  input?: Partial<SaveCareNoteInput>,
): Promise<CareNoteDetail> {
  assertCareAccess(context);
  const existing = await getNote(db, context, recordId, allowed);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("A signed record cannot be submitted again.");
  }
  if (existing.authorId !== context.userId && context.role === "residential_support_worker") {
    throw new AccessDeniedError();
  }
  const merged = mergeInput(existing, input);
  const body = buildBody(existing.type, merged);
  validateBody(existing.type, body);
  const person = await getYoungPersonSummary(db, context, merged.childId);
  const occurredAt = parseOccurredAt(merged.occurredAt);
  const nextVersion = existing.currentVersion + 1;
  await writeVersion(db, context, existing.id, nextVersion, body, "Submitted for review");
  await db.$executeRaw`
    UPDATE care_record
    SET status = 'submitted',
        occurred_at = ${occurredAt}::timestamptz,
        child_id = ${person.id}::uuid,
        home_id = ${person.homeId}::uuid,
        current_version = ${nextVersion},
        updated_at = now()
    WHERE id = ${existing.id}::uuid
      AND status <> 'signed'
  `;
  return getNote(db, context, existing.id, allowed);
}

async function signNote(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  allowed: readonly CareNoteType[],
): Promise<CareNoteDetail> {
  assertCareAccess(context);
  if (!signRoles.has(context.role)) {
    throw new RecordBodyValidationError("Only a shift lead or manager can sign this record.");
  }
  const existing = await getNote(db, context, recordId, allowed);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("This record is already signed.");
  }
  if (existing.status === "draft") {
    throw new RecordBodyValidationError("Submit the record before signing.");
  }
  validateBody(existing.type, existing.body);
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
  return getNote(db, context, existing.id, allowed);
}

function buildBody(type: CareNoteType, input: SaveCareNoteInput): Record<string, unknown> {
  if (type === "voice_of_child") {
    const childWords = (input.childWords ?? "").trim();
    if (!childWords) throw new RecordBodyValidationError("Record what the young person said.");
    const body: Record<string, unknown> = { child_words: childWords };
    if (input.context?.trim()) body.context = input.context.trim();
    if (input.notes?.trim()) body.notes = input.notes.trim();
    return body;
  }

  const whatHappened = (input.whatHappened ?? "").trim();
  if (!whatHappened) throw new RecordBodyValidationError("Write what happened.");
  const body: Record<string, unknown> = { what_happened: whatHappened };

  if (type === "key_work") {
    if (input.goals?.trim()) body.goals = input.goals.trim();
    if (input.childWords?.trim()) body.child_words = input.childWords.trim();
  }
  if (type === "education") {
    if (input.setting?.trim()) body.setting = input.setting.trim();
    if (input.attendance) body.attendance = input.attendance;
  }
  if (type === "health") {
    if (input.appointmentType?.trim()) body.appointment_type = input.appointmentType.trim();
    if (input.outcome?.trim()) body.outcome = input.outcome.trim();
  }
  if (type === "family_time") {
    const whoWith = (input.whoWith ?? "").trim();
    if (!whoWith) throw new RecordBodyValidationError("Say who the family time was with.");
    body.who_with = whoWith;
    if (input.location?.trim()) body.location = input.location.trim();
    if (input.childWords?.trim()) body.child_words = input.childWords.trim();
  }
  if (input.notes?.trim()) body.notes = input.notes.trim();
  return body;
}

function mergeInput(existing: CareNoteDetail, input?: Partial<SaveCareNoteInput>): SaveCareNoteInput {
  const body = existing.body;
  const merged: SaveCareNoteInput = {
    type: existing.type,
    childId: input?.childId ?? existing.childId,
    occurredAt: input?.occurredAt ?? existing.occurredAt,
  };
  if (input?.whatHappened !== undefined) merged.whatHappened = input.whatHappened;
  else if (typeof body.what_happened === "string") merged.whatHappened = body.what_happened;
  if (input?.childWords !== undefined) merged.childWords = input.childWords;
  else if (typeof body.child_words === "string") merged.childWords = body.child_words;
  if (input?.goals !== undefined) merged.goals = input.goals;
  else if (typeof body.goals === "string") merged.goals = body.goals;
  if (input?.setting !== undefined) merged.setting = input.setting;
  else if (typeof body.setting === "string") merged.setting = body.setting;
  if (input?.attendance) merged.attendance = input.attendance;
  else if (
    body.attendance === "present" ||
    body.attendance === "absent" ||
    body.attendance === "late" ||
    body.attendance === "not_applicable"
  ) {
    merged.attendance = body.attendance;
  }
  if (input?.appointmentType !== undefined) merged.appointmentType = input.appointmentType;
  else if (typeof body.appointment_type === "string") merged.appointmentType = body.appointment_type;
  if (input?.outcome !== undefined) merged.outcome = input.outcome;
  else if (typeof body.outcome === "string") merged.outcome = body.outcome;
  if (input?.whoWith !== undefined) merged.whoWith = input.whoWith;
  else if (typeof body.who_with === "string") merged.whoWith = body.who_with;
  if (input?.location !== undefined) merged.location = input.location;
  else if (typeof body.location === "string") merged.location = body.location;
  if (input?.context !== undefined) merged.context = input.context;
  else if (typeof body.context === "string") merged.context = body.context;
  if (input?.notes !== undefined) merged.notes = input.notes;
  else if (typeof body.notes === "string") merged.notes = body.notes;
  return merged;
}

function toRow(
  row: {
    id: string;
    child_id: string;
    preferred_name_enc: Buffer;
    home_id: string;
    home_name: string;
    author_id: string;
    type: string;
    status: string;
    occurred_at: Date;
    current_version: number;
    body: unknown;
  },
  dataKey: Buffer,
): CareNoteRow {
  const body = asBody(row.body);
  const type = row.type as CareNoteType;
  return {
    id: row.id,
    ref: shortRef(type, row.id),
    childId: row.child_id,
    preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), dataKey),
    homeId: row.home_id,
    homeName: row.home_name,
    authorId: row.author_id,
    type,
    status: row.status as CareNoteRow["status"],
    occurredAt: row.occurred_at.toISOString(),
    summary: summaryFrom(type, body),
    currentVersion: row.current_version,
    childWords: typeof body.child_words === "string" && body.child_words.trim() ? body.child_words.trim() : null,
    detail: detailFrom(type, body),
  };
}

function summaryFrom(type: CareNoteType, body: Record<string, unknown>): string {
  if (type === "voice_of_child" && typeof body.child_words === "string") {
    return body.child_words.trim().slice(0, 180);
  }
  if (typeof body.what_happened === "string" && body.what_happened.trim()) {
    return body.what_happened.trim().slice(0, 180);
  }
  return "No summary yet.";
}

function detailFrom(type: CareNoteType, body: Record<string, unknown>): string | null {
  if (type === "health" && typeof body.appointment_type === "string") return body.appointment_type;
  if (type === "education" && typeof body.setting === "string") return body.setting;
  if (type === "family_time" && typeof body.who_with === "string") return body.who_with;
  if (type === "key_work" && typeof body.goals === "string") return body.goals;
  if (type === "voice_of_child" && typeof body.context === "string") return body.context;
  return null;
}

function figuresFrom(records: readonly CareNoteRow[]) {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  return {
    open: records.filter((row) => row.status !== "signed").length,
    thisMonth: records.filter((row) => Date.parse(row.occurredAt) >= monthStart.getTime()).length,
    health: records.filter((row) => row.type === "health").length,
    education: records.filter((row) => row.type === "education").length,
    keyWork: records.filter((row) => row.type === "key_work").length,
    familyTime: records.filter((row) => row.type === "family_time").length,
    voice: records.filter((row) => row.type === "voice_of_child" || row.childWords).length,
  };
}

function tabType(tab: string, allowed: readonly CareNoteType[]): string | null {
  if (tab === "open" || tab === "voice") return tab;
  if ((allowed as readonly string[]).includes(tab)) return tab;
  if (tab === "family" && allowed.includes("family_time")) return "family_time";
  if (tab === "key" && allowed.includes("key_work")) return "key_work";
  return null;
}

function parseType(value: string, allowed: readonly CareNoteType[]): CareNoteType {
  if ((allowed as readonly string[]).includes(value)) return value as CareNoteType;
  throw new RecordBodyValidationError("Choose a record type.");
}

function assertTypeIn(type: string, allowed: Set<string>) {
  if (!allowed.has(type)) throw new RecordBodyValidationError("Choose a record type.");
}

function parseOccurredAt(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new RecordBodyValidationError("Enter a valid date and time.");
  return new Date(parsed).toISOString();
}

function asBody(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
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

function shortRef(type: CareNoteType, id: string): string {
  const hex = id.replaceAll("-", "").slice(-4).toUpperCase();
  if (type === "health") return `HEA-${hex}`;
  if (type === "education") return `EDU-${hex}`;
  if (type === "key_work") return `KEY-${hex}`;
  if (type === "family_time") return `FAM-${hex}`;
  return `VOC-${hex}`;
}

function assertCareAccess(context: RequestContext) {
  if (!careRoles.has(context.role)) throw new AccessDeniedError();
}

export function isCareNoteType(value: string): value is CareNoteType {
  return healthSet.has(value) || keyWorkSet.has(value);
}

export function labelCareNoteType(type: CareNoteType | RecordType): string {
  if (type === "health") return "Health";
  if (type === "education") return "Education";
  if (type === "key_work") return "Key work";
  if (type === "family_time") return "Family time";
  if (type === "voice_of_child") return "Voice of the child";
  return type;
}
