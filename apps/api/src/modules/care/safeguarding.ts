// T-031. FR-REC-1, FR-REC-9.
// Safeguarding concerns and complaints. Flags alert named people, not a shared inbox.

import { randomUUID } from "node:crypto";
import { AccessDeniedError, listAlertablePeople } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys, getYoungPersonSummary } from "../child/public";
import { RecordBodyValidationError, validateBody } from "./validate-body";

export const SAFEGUARDING_TYPES = ["safeguarding_concern", "complaint"] as const;
export type SafeguardingType = (typeof SAFEGUARDING_TYPES)[number];

export type SafeguardingFlag = {
  id: string;
  notifiedUserId: string;
  notifiedName: string | null;
  method: string;
  sentAt: string;
  acknowledgedAt: string | null;
  notes: string | null;
};

export type SafeguardingRow = {
  id: string;
  ref: string;
  childId: string;
  preferredName: string;
  homeId: string;
  homeName: string;
  authorId: string;
  type: SafeguardingType;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  summary: string;
  currentVersion: number;
  category: string | null;
  about: string | null;
  stage: string | null;
  progress: string | null;
  referredTo: string | null;
  flagCount: number;
};

export type SafeguardingDetail = SafeguardingRow & {
  body: Record<string, unknown>;
  flags: readonly SafeguardingFlag[];
};

export type SafeguardingList = {
  records: readonly SafeguardingRow[];
  figures: {
    openConcerns: number;
    openComplaints: number;
    allegations: number;
    flagsWaiting: number;
  };
  people: readonly { id: string; name: string; role: string }[];
};

export type SaveSafeguardingInput = {
  type: SafeguardingType;
  childId: string;
  occurredAt: string;
  whatHappened: string;
  category?: "concern" | "allegation" | "exploitation" | "online" | "other";
  about?: string;
  referredTo?: string;
  owner?: string;
  progress?: "open" | "investigation" | "strategy" | "closed";
  complainant?: string;
  stage?: "received" | "investigating" | "resolved";
  kind?: "complaint" | "compliment";
  dueAt?: string;
  notes?: string;
  namedPersonIds?: readonly string[];
};

const leadRoles = new Set(["shift_lead", "registered_manager", "responsible_individual"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listSafeguarding(
  db: RequestDb,
  context: RequestContext,
  filter: { tab?: string; homeId?: string } = {},
): Promise<SafeguardingList> {
  assertLeadAccess(context);
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const homeId = filter.homeId && uuidPattern.test(filter.homeId) ? filter.homeId.toLowerCase() : null;
  const tab = filter.tab ?? "all";
  const people = await listAlertablePeople(db, context);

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
      flag_count: number;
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
      v.body,
      (
        SELECT count(*)::int FROM notification AS n
        WHERE n.record_id = r.id AND n.recipient = 'named_person'
      ) AS flag_count
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN home AS h ON h.id = r.home_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.type IN ('safeguarding_concern', 'complaint')
      AND (${homeId}::text IS NULL OR r.home_id = ${homeId}::uuid)
      AND (
        ${tab}::text = 'all'
        OR (${tab}::text = 'concerns' AND r.type = 'safeguarding_concern')
        OR (${tab}::text = 'allegations' AND r.type = 'safeguarding_concern'
            AND COALESCE(v.body->>'category', '') = 'allegation')
        OR (${tab}::text = 'complaints' AND r.type = 'complaint')
        OR (${tab}::text = 'open' AND (
          (r.type = 'safeguarding_concern' AND COALESCE(v.body->>'progress', 'open') <> 'closed')
          OR (r.type = 'complaint' AND COALESCE(v.body->>'stage', 'received') <> 'resolved')
        ))
      )
    ORDER BY r.occurred_at DESC, r.id
  `;

  const records = rows.map((row) => toRow(row, keys.dataKey));
  return { records, figures: figuresFrom(records), people: [...people] };
}

export async function getSafeguarding(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<SafeguardingDetail> {
  assertLeadAccess(context);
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
      type: string;
      status: string;
      occurred_at: Date;
      current_version: number;
      body: unknown;
      flag_count: number;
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
      v.body,
      (
        SELECT count(*)::int FROM notification AS n
        WHERE n.record_id = r.id AND n.recipient = 'named_person'
      ) AS flag_count
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN home AS h ON h.id = r.home_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.id = ${recordId.toLowerCase()}::uuid
      AND r.type IN ('safeguarding_concern', 'complaint')
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  const base = toRow(row, keys.dataKey);
  const people = await listAlertablePeople(db, context);
  const names = new Map(people.map((person) => [person.id, person.name]));
  const flags = await listFlags(db, base.id, names);
  return { ...base, body: asBody(row.body), flags };
}

export async function saveSafeguardingDraft(
  db: RequestDb,
  context: RequestContext,
  input: SaveSafeguardingInput,
  recordId?: string,
): Promise<SafeguardingDetail> {
  assertLeadAccess(context);
  const type = parseType(input.type);
  const body = buildBody(type, input);
  validateBody(type, body);
  const occurredAt = parseOccurredAt(input.occurredAt);
  const person = await getYoungPersonSummary(db, context, input.childId);

  if (recordId) {
    const existing = await getSafeguarding(db, context, recordId);
    if (existing.status !== "draft") throw new RecordBodyValidationError("Only a draft can be edited.");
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
    return getSafeguarding(db, context, existing.id);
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
  return getSafeguarding(db, context, id);
}

export async function submitSafeguarding(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  input?: Partial<SaveSafeguardingInput>,
): Promise<SafeguardingDetail> {
  assertLeadAccess(context);
  const existing = await getSafeguarding(db, context, recordId);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("A signed record cannot be submitted again.");
  }
  const merged = mergeInput(existing, input);
  const body = buildBody(existing.type, merged);
  validateBody(existing.type, body);

  if (existing.type === "safeguarding_concern") {
    const named = uniqueIds(merged.namedPersonIds ?? []);
    if (named.length === 0 && existing.flagCount === 0) {
      // FR-REC-9
      throw new RecordBodyValidationError("Alert at least one named person. Do not use a shared inbox.");
    }
  }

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

  if (existing.type === "safeguarding_concern") {
    await raiseFlags(db, context, existing.id, merged.namedPersonIds ?? []);
  }

  return getSafeguarding(db, context, existing.id);
}

export async function signSafeguarding(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<SafeguardingDetail> {
  assertLeadAccess(context);
  if (context.role === "shift_lead") {
    throw new RecordBodyValidationError("Only a registered manager or RI can sign this record.");
  }
  const existing = await getSafeguarding(db, context, recordId);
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
  return getSafeguarding(db, context, existing.id);
}

export async function raiseSafeguardingFlags(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  namedPersonIds: readonly string[],
  notes?: string,
): Promise<SafeguardingDetail> {
  assertLeadAccess(context);
  const existing = await getSafeguarding(db, context, recordId);
  if (existing.type !== "safeguarding_concern") {
    throw new RecordBodyValidationError("Named-person flags apply to safeguarding concerns.");
  }
  await raiseFlags(db, context, existing.id, namedPersonIds, notes);
  return getSafeguarding(db, context, existing.id);
}

export async function acknowledgeSafeguardingFlag(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  flagId: string,
): Promise<SafeguardingDetail> {
  assertLeadAccess(context);
  const existing = await getSafeguarding(db, context, recordId);
  if (!uuidPattern.test(flagId)) throw new AccessDeniedError();
  const at = new Date().toISOString();
  await db.$executeRaw`
    UPDATE notification
    SET acknowledged_at = ${at}::timestamptz
    WHERE id = ${flagId.toLowerCase()}::uuid
      AND record_id = ${existing.id}::uuid
      AND recipient = 'named_person'
      AND acknowledged_at IS NULL
  `;
  return getSafeguarding(db, context, existing.id);
}

async function raiseFlags(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  namedPersonIds: readonly string[],
  notes?: string,
) {
  const people = await listAlertablePeople(db, context);
  const allowed = new Set(people.map((person) => person.id));
  const ids = uniqueIds(namedPersonIds).filter((id) => allowed.has(id));
  if (ids.length === 0) {
    throw new RecordBodyValidationError("Choose at least one named person to alert.");
  }
  const sentAt = new Date().toISOString();
  const noteText = notes?.trim() ? notes.trim().slice(0, 2000) : "Safeguarding flag";
  for (const userId of ids) {
    await db.$executeRaw`
      INSERT INTO notification (
        id, tenant_id, record_id, recipient, method, sent_at, notes, notified_user_id, created_by
      ) VALUES (
        ${randomUUID()}::uuid,
        ${context.tenantId}::uuid,
        ${recordId}::uuid,
        'named_person',
        'portal',
        ${sentAt}::timestamptz,
        ${noteText},
        ${userId}::uuid,
        ${context.userId}::uuid
      )
    `;
  }
}

async function listFlags(
  db: RequestDb,
  recordId: string,
  names: ReadonlyMap<string, string>,
): Promise<SafeguardingFlag[]> {
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      notified_user_id: string | null;
      method: string;
      sent_at: Date;
      acknowledged_at: Date | null;
      notes: string | null;
    }>
  >`
    SELECT
      n.id::text,
      n.notified_user_id::text,
      n.method,
      n.sent_at,
      n.acknowledged_at,
      n.notes
    FROM notification AS n
    WHERE n.record_id = ${recordId}::uuid
      AND n.recipient = 'named_person'
    ORDER BY n.sent_at DESC, n.id
  `;
  return rows
    .filter((row) => row.notified_user_id)
    .map((row) => ({
      id: row.id,
      notifiedUserId: row.notified_user_id!,
      notifiedName: names.get(row.notified_user_id!) ?? null,
      method: row.method,
      sentAt: row.sent_at.toISOString(),
      acknowledgedAt: row.acknowledged_at ? row.acknowledged_at.toISOString() : null,
      notes: row.notes,
    }));
}

function buildBody(type: SafeguardingType, input: SaveSafeguardingInput): Record<string, unknown> {
  const whatHappened = input.whatHappened.trim();
  if (!whatHappened) throw new RecordBodyValidationError("Write what happened.");

  if (type === "complaint") {
    const complainant = (input.complainant ?? "").trim();
    if (!complainant) throw new RecordBodyValidationError("Enter who raised the complaint.");
    const body: Record<string, unknown> = {
      what_happened: whatHappened,
      complainant,
      stage: input.stage ?? "received",
      kind: input.kind ?? "complaint",
    };
    if (input.about?.trim()) body.about = input.about.trim();
    if (input.dueAt?.trim()) body.due_at = parseOccurredAt(input.dueAt);
    if (input.notes?.trim()) body.notes = input.notes.trim();
    return body;
  }

  const category = input.category ?? "concern";
  const body: Record<string, unknown> = {
    what_happened: whatHappened,
    category,
    progress: input.progress ?? "open",
  };
  if (input.about?.trim()) body.about = input.about.trim();
  if (input.referredTo?.trim()) body.referred_to = input.referredTo.trim();
  if (input.owner?.trim()) body.owner = input.owner.trim();
  if (input.notes?.trim()) body.notes = input.notes.trim();
  return body;
}

function mergeInput(existing: SafeguardingDetail, input?: Partial<SaveSafeguardingInput>): SaveSafeguardingInput {
  const body = existing.body;
  const merged: SaveSafeguardingInput = {
    type: existing.type,
    childId: input?.childId ?? existing.childId,
    occurredAt: input?.occurredAt ?? existing.occurredAt,
    whatHappened:
      input?.whatHappened ??
      (typeof body.what_happened === "string" ? body.what_happened : ""),
  };
  if (input?.namedPersonIds) merged.namedPersonIds = input.namedPersonIds;
  if (input?.category) merged.category = input.category;
  else if (
    body.category === "concern" ||
    body.category === "allegation" ||
    body.category === "exploitation" ||
    body.category === "online" ||
    body.category === "other"
  ) {
    merged.category = body.category;
  }
  if (input?.about !== undefined) merged.about = input.about;
  else if (typeof body.about === "string") merged.about = body.about;
  if (input?.referredTo !== undefined) merged.referredTo = input.referredTo;
  else if (typeof body.referred_to === "string") merged.referredTo = body.referred_to;
  if (input?.owner !== undefined) merged.owner = input.owner;
  else if (typeof body.owner === "string") merged.owner = body.owner;
  if (input?.progress) merged.progress = input.progress;
  else if (
    body.progress === "open" ||
    body.progress === "investigation" ||
    body.progress === "strategy" ||
    body.progress === "closed"
  ) {
    merged.progress = body.progress;
  }
  if (input?.complainant !== undefined) merged.complainant = input.complainant;
  else if (typeof body.complainant === "string") merged.complainant = body.complainant;
  if (input?.stage) merged.stage = input.stage;
  else if (body.stage === "received" || body.stage === "investigating" || body.stage === "resolved") {
    merged.stage = body.stage;
  }
  if (input?.kind) merged.kind = input.kind;
  else if (body.kind === "complaint" || body.kind === "compliment") merged.kind = body.kind;
  if (input?.dueAt !== undefined) merged.dueAt = input.dueAt;
  else if (typeof body.due_at === "string") merged.dueAt = body.due_at;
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
    flag_count: number;
  },
  dataKey: Buffer,
): SafeguardingRow {
  const body = asBody(row.body);
  const type = row.type as SafeguardingType;
  return {
    id: row.id,
    ref: shortRef(type, row.id),
    childId: row.child_id,
    preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), dataKey),
    homeId: row.home_id,
    homeName: row.home_name,
    authorId: row.author_id,
    type,
    status: row.status as SafeguardingRow["status"],
    occurredAt: row.occurred_at.toISOString(),
    summary:
      typeof body.what_happened === "string" && body.what_happened.trim()
        ? body.what_happened.trim().slice(0, 180)
        : "No summary yet.",
    currentVersion: row.current_version,
    category: typeof body.category === "string" ? body.category : null,
    about:
      typeof body.about === "string"
        ? body.about
        : typeof body.complainant === "string"
          ? body.complainant
          : null,
    stage: typeof body.stage === "string" ? body.stage : null,
    progress: typeof body.progress === "string" ? body.progress : null,
    referredTo: typeof body.referred_to === "string" ? body.referred_to : null,
    flagCount: row.flag_count,
  };
}

function figuresFrom(records: readonly SafeguardingRow[]) {
  return {
    openConcerns: records.filter(
      (row) => row.type === "safeguarding_concern" && row.progress !== "closed",
    ).length,
    openComplaints: records.filter(
      (row) => row.type === "complaint" && row.stage !== "resolved",
    ).length,
    allegations: records.filter((row) => row.category === "allegation").length,
    flagsWaiting: records.reduce((sum, row) => sum + (row.type === "safeguarding_concern" ? row.flagCount : 0), 0),
  };
}

function parseType(value: string): SafeguardingType {
  if (value === "safeguarding_concern" || value === "complaint") return value;
  throw new RecordBodyValidationError("Choose a record type.");
}

function parseOccurredAt(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new RecordBodyValidationError("Enter a valid date and time.");
  return new Date(parsed).toISOString();
}

function uniqueIds(values: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    if (!uuidPattern.test(value)) continue;
    const id = value.toLowerCase();
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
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

function shortRef(type: SafeguardingType, id: string): string {
  const hex = id.replaceAll("-", "").slice(-4).toUpperCase();
  return type === "complaint" ? `CP-${hex}` : `SG-${hex}`;
}

function assertLeadAccess(context: RequestContext) {
  if (!leadRoles.has(context.role)) throw new AccessDeniedError();
}
