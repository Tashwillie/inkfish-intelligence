// T-027. FR-REC-1, FR-REC-9.
// Incidents and physical interventions, with a Reg 40 notification trail.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys, getYoungPersonSummary } from "../child/public";
import { RecordBodyValidationError, validateBody } from "./validate-body";
import type { RecordType } from "./record-types";

export const INCIDENT_RECORD_TYPES = ["incident", "physical_intervention", "missing_episode"] as const;
export type IncidentRecordType = (typeof INCIDENT_RECORD_TYPES)[number];

export type NotificationRecipient =
  | "ofsted"
  | "placing_authority"
  | "police"
  | "parent_carer"
  | "named_person"
  | "other";

export type NotificationMethod = "email" | "phone" | "portal" | "in_person" | "other";

export type IncidentRow = {
  id: string;
  ref: string;
  childId: string;
  preferredName: string;
  homeId: string;
  homeName: string;
  authorId: string;
  type: IncidentRecordType;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  severity: "low" | "medium" | "high" | null;
  summary: string;
  reg40: "sent" | "due" | "no";
  review: "signed" | "in_review" | "draft";
  currentVersion: number;
};

export type IncidentNotification = {
  id: string;
  recipient: NotificationRecipient;
  method: NotificationMethod;
  sentAt: string;
  acknowledgedAt: string | null;
  notes: string | null;
  notifiedUserId: string | null;
};

export type IncidentDetail = {
  id: string;
  ref: string;
  childId: string;
  preferredName: string;
  homeId: string;
  homeName: string;
  authorId: string;
  type: IncidentRecordType;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  severity: "low" | "medium" | "high" | null;
  body: Record<string, unknown>;
  currentVersion: number;
  reg40: "sent" | "due" | "no";
  notifications: readonly IncidentNotification[];
};

export type IncidentsFilter = {
  tab?: "all" | "open" | "physical" | "missing" | "notifiable";
  homeId?: string;
  status?: "all" | "draft" | "submitted" | "signed";
};

export type IncidentsList = {
  incidents: readonly IncidentRow[];
  figures: {
    open: number;
    openHigh: number;
    thisMonth: number;
    physicalInterventions: number;
    missingEpisodes: number;
    reg40Sent: number;
  };
};

export type SaveIncidentInput = {
  type: IncidentRecordType;
  childId: string;
  occurredAt: string;
  whatHappened: string;
  severity?: "low" | "medium" | "high";
  location?: string;
  actionsTaken?: string;
  peopleNotified?: string;
  technique?: string;
  durationMinutes?: number;
  injuries?: string;
  debrief?: string;
  reportedAt?: string;
  returnedAt?: string;
  riskLevel?: "low" | "medium" | "high";
  agenciesNotified?: string;
  notes?: string;
};

export type RecordNotificationInput = {
  recipient: NotificationRecipient;
  method: NotificationMethod;
  sentAt: string;
  notes?: string;
  notifiedUserId?: string;
  acknowledgedAt?: string;
};

const careRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);

const reviewRoles = new Set(["shift_lead", "registered_manager", "responsible_individual"]);

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const recipientSet = new Set<NotificationRecipient>([
  "ofsted",
  "placing_authority",
  "police",
  "parent_carer",
  "named_person",
  "other",
]);

const methodSet = new Set<NotificationMethod>(["email", "phone", "portal", "in_person", "other"]);

export async function listIncidents(
  db: RequestDb,
  context: RequestContext,
  filter: IncidentsFilter = {},
): Promise<IncidentsList> {
  assertCareAccess(context);
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const homeId = filter.homeId && uuidPattern.test(filter.homeId) ? filter.homeId.toLowerCase() : null;
  const tab = filter.tab ?? "all";
  const status = filter.status ?? "all";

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
      ofsted_sent: boolean;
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
      EXISTS (
        SELECT 1 FROM notification AS n
        WHERE n.record_id = r.id AND n.recipient = 'ofsted'
      ) AS ofsted_sent
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN home AS h ON h.id = r.home_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.type IN ('incident', 'physical_intervention', 'missing_episode')
      AND (${homeId}::text IS NULL OR r.home_id = ${homeId}::uuid)
      AND (
        ${status}::text = 'all'
        OR r.status = ${status}
      )
      AND (
        ${tab}::text = 'all'
        OR (${tab}::text = 'open' AND r.status IN ('draft', 'submitted'))
        OR (${tab}::text = 'physical' AND r.type = 'physical_intervention')
        OR (${tab}::text = 'missing' AND r.type = 'missing_episode')
        OR (
          ${tab}::text = 'notifiable'
          AND (
            EXISTS (
              SELECT 1 FROM notification AS n WHERE n.record_id = r.id AND n.recipient = 'ofsted'
            )
            OR COALESCE(v.body->>'severity', '') = 'high'
            OR COALESCE(v.body->>'risk_level', '') = 'high'
          )
        )
      )
    ORDER BY r.occurred_at DESC, r.id
  `;

  const incidents = rows.map((row) => toRow(row, keys.dataKey));
  return { incidents, figures: figuresFrom(incidents) };
}

export async function getIncident(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<IncidentDetail> {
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
      type: string;
      status: string;
      occurred_at: Date;
      current_version: number;
      body: unknown;
      ofsted_sent: boolean;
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
      EXISTS (
        SELECT 1 FROM notification AS n
        WHERE n.record_id = r.id AND n.recipient = 'ofsted'
      ) AS ofsted_sent
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN home AS h ON h.id = r.home_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.id = ${recordId.toLowerCase()}::uuid
      AND r.type IN ('incident', 'physical_intervention', 'missing_episode')
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();

  const notifications = await listNotifications(db, row.id);
  const base = toRow(row, keys.dataKey);
  return {
    id: base.id,
    ref: base.ref,
    childId: base.childId,
    preferredName: base.preferredName,
    homeId: base.homeId,
    homeName: base.homeName,
    authorId: base.authorId,
    type: base.type,
    status: base.status,
    occurredAt: base.occurredAt,
    severity: base.severity,
    body: asBody(row.body),
    currentVersion: base.currentVersion,
    reg40: base.reg40,
    notifications,
  };
}

export async function saveIncidentDraft(
  db: RequestDb,
  context: RequestContext,
  input: SaveIncidentInput,
  recordId?: string,
): Promise<IncidentDetail> {
  assertCareAccess(context);
  const type = parseType(input.type);
  const body = buildBody(type, input);
  validateBody(type, body);
  const occurredAt = parseOccurredAt(input.occurredAt);
  const person = await getYoungPersonSummary(db, context, input.childId);

  if (recordId) {
    const existing = await getIncident(db, context, recordId);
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
    return getIncident(db, context, existing.id);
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
  return getIncident(db, context, id);
}

export async function submitIncident(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  input?: Partial<SaveIncidentInput>,
): Promise<IncidentDetail> {
  assertCareAccess(context);
  const existing = await getIncident(db, context, recordId);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("A signed record cannot be submitted again.");
  }
  if (existing.authorId !== context.userId && context.role === "residential_support_worker") {
    throw new AccessDeniedError();
  }

  const merged = mergeInput(existing, input);
  const body = buildBody(existing.type, merged);
  validateBody(existing.type as RecordType, body);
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
      AND status IN ('draft', 'submitted')
  `;
  return getIncident(db, context, existing.id);
}

export async function signIncident(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<IncidentDetail> {
  assertCareAccess(context);
  if (!reviewRoles.has(context.role)) throw new AccessDeniedError();
  const existing = await getIncident(db, context, recordId);
  if (existing.status !== "submitted") {
    throw new RecordBodyValidationError("Only a submitted record can be signed.");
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
  return getIncident(db, context, existing.id);
}

export async function recordNotification(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  input: RecordNotificationInput,
): Promise<IncidentDetail> {
  assertCareAccess(context);
  if (!reviewRoles.has(context.role)) throw new AccessDeniedError();
  const existing = await getIncident(db, context, recordId);
  if (!recipientSet.has(input.recipient)) {
    throw new RecordBodyValidationError("Choose who was notified.");
  }
  if (!methodSet.has(input.method)) {
    throw new RecordBodyValidationError("Choose how they were notified.");
  }
  if (input.recipient === "named_person") {
    // FR-REC-9. Named people, not a shared inbox.
    if (!input.notifiedUserId || !uuidPattern.test(input.notifiedUserId)) {
      throw new RecordBodyValidationError("Name the person who was alerted.");
    }
  }
  const sentAt = parseOccurredAt(input.sentAt);
  const acknowledgedAt =
    input.acknowledgedAt && input.acknowledgedAt.trim()
      ? parseOccurredAt(input.acknowledgedAt)
      : null;
  const notes = input.notes?.trim() ? input.notes.trim().slice(0, 2000) : null;
  const notifiedUserId =
    input.recipient === "named_person" && input.notifiedUserId
      ? input.notifiedUserId.toLowerCase()
      : null;
  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO notification (
      id, tenant_id, record_id, recipient, method, sent_at, acknowledged_at, notes, notified_user_id, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${existing.id}::uuid,
      ${input.recipient},
      ${input.method},
      ${sentAt}::timestamptz,
      ${acknowledgedAt}::timestamptz,
      ${notes},
      ${notifiedUserId}::uuid,
      ${context.userId}::uuid
    )
  `;
  return getIncident(db, context, existing.id);
}

export async function acknowledgeNotification(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  notificationId: string,
  acknowledgedAt: string,
): Promise<IncidentDetail> {
  assertCareAccess(context);
  if (!reviewRoles.has(context.role)) throw new AccessDeniedError();
  const existing = await getIncident(db, context, recordId);
  if (!uuidPattern.test(notificationId)) throw new AccessDeniedError();
  const at = parseOccurredAt(acknowledgedAt);
  await db.$executeRaw`
    UPDATE notification
    SET acknowledged_at = ${at}::timestamptz
    WHERE id = ${notificationId.toLowerCase()}::uuid
      AND record_id = ${existing.id}::uuid
      AND acknowledged_at IS NULL
  `;
  return getIncident(db, context, existing.id);
}

async function listNotifications(db: RequestDb, recordId: string): Promise<IncidentNotification[]> {
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      recipient: string;
      method: string;
      sent_at: Date;
      acknowledged_at: Date | null;
      notes: string | null;
      notified_user_id: string | null;
    }>
  >`
    SELECT
      id::text,
      recipient,
      method,
      sent_at,
      acknowledged_at,
      notes,
      notified_user_id::text
    FROM notification
    WHERE record_id = ${recordId}::uuid
    ORDER BY sent_at ASC, id
  `;
  return rows.map((row) => ({
    id: row.id,
    recipient: row.recipient as NotificationRecipient,
    method: row.method as NotificationMethod,
    sentAt: row.sent_at.toISOString(),
    acknowledgedAt: row.acknowledged_at ? row.acknowledged_at.toISOString() : null,
    notes: row.notes,
    notifiedUserId: row.notified_user_id,
  }));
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
    ofsted_sent: boolean;
  },
  dataKey: Buffer,
): IncidentRow {
  const body = asBody(row.body);
  const severity = severityFromBody(body, row.type);
  const status = row.status as IncidentRow["status"];
  return {
    id: row.id,
    ref: shortRef(row.id),
    childId: row.child_id,
    preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), dataKey),
    homeId: row.home_id,
    homeName: row.home_name,
    authorId: row.author_id,
    type: row.type as IncidentRecordType,
    status,
    occurredAt: row.occurred_at.toISOString(),
    severity,
    summary: summaryFromBody(body),
    reg40: reg40Status(row.ofsted_sent, severity, row.type),
    review: status === "signed" ? "signed" : status === "submitted" ? "in_review" : "draft",
    currentVersion: row.current_version,
  };
}

function figuresFrom(incidents: readonly IncidentRow[]) {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const open = incidents.filter((row) => row.status !== "signed");
  return {
    open: open.length,
    openHigh: open.filter((row) => row.severity === "high").length,
    thisMonth: incidents.filter((row) => Date.parse(row.occurredAt) >= monthStart.getTime()).length,
    physicalInterventions: incidents.filter((row) => row.type === "physical_intervention").length,
    missingEpisodes: incidents.filter((row) => row.type === "missing_episode").length,
    reg40Sent: incidents.filter((row) => row.reg40 === "sent").length,
  };
}

function reg40Status(
  ofstedSent: boolean,
  severity: IncidentRow["severity"],
  type: string,
): IncidentRow["reg40"] {
  if (ofstedSent) return "sent";
  if (severity === "high" || type === "missing_episode") return "due";
  return "no";
}

function severityFromBody(body: Record<string, unknown>, type: string): IncidentRow["severity"] {
  if (type === "incident" && typeof body.severity === "string") {
    if (body.severity === "low" || body.severity === "medium" || body.severity === "high") return body.severity;
  }
  if (type === "missing_episode" && typeof body.risk_level === "string") {
    if (body.risk_level === "low" || body.risk_level === "medium" || body.risk_level === "high") {
      return body.risk_level;
    }
  }
  if (type === "physical_intervention") return "medium";
  return null;
}

function buildBody(type: IncidentRecordType, input: SaveIncidentInput): Record<string, unknown> {
  if (type === "incident") {
    const body: Record<string, unknown> = {
      what_happened: input.whatHappened.trim(),
      severity: input.severity ?? "medium",
    };
    if (input.location?.trim()) body.location = input.location.trim();
    if (input.actionsTaken?.trim()) body.actions_taken = input.actionsTaken.trim();
    if (input.peopleNotified?.trim()) body.people_notified = input.peopleNotified.trim();
    if (input.notes?.trim()) body.notes = input.notes.trim();
    return body;
  }
  if (type === "physical_intervention") {
    if (input.durationMinutes === undefined || Number.isNaN(input.durationMinutes)) {
      throw new RecordBodyValidationError("Enter how long the intervention lasted, in minutes.");
    }
    const body: Record<string, unknown> = {
      what_happened: input.whatHappened.trim(),
      technique: (input.technique ?? "").trim(),
      duration_minutes: input.durationMinutes,
    };
    if (input.injuries?.trim()) body.injuries = input.injuries.trim();
    if (input.debrief?.trim()) body.debrief = input.debrief.trim();
    if (input.notes?.trim()) body.notes = input.notes.trim();
    return body;
  }
  const body: Record<string, unknown> = {
    what_happened: input.whatHappened.trim(),
    reported_at: (input.reportedAt ?? input.occurredAt).trim(),
  };
  if (input.returnedAt?.trim()) body.returned_at = input.returnedAt.trim();
  if (input.riskLevel) body.risk_level = input.riskLevel;
  if (input.agenciesNotified?.trim()) body.agencies_notified = input.agenciesNotified.trim();
  if (input.notes?.trim()) body.notes = input.notes.trim();
  return body;
}

function mergeInput(existing: IncidentDetail, input?: Partial<SaveIncidentInput>): SaveIncidentInput {
  const body = existing.body;
  const merged: SaveIncidentInput = {
    type: existing.type,
    childId: input?.childId ?? existing.childId,
    occurredAt: input?.occurredAt ?? existing.occurredAt,
    whatHappened:
      input?.whatHappened ?? (typeof body.what_happened === "string" ? body.what_happened : ""),
  };
  if (input?.severity) merged.severity = input.severity;
  else if (typeof body.severity === "string") {
    if (body.severity === "low" || body.severity === "medium" || body.severity === "high") {
      merged.severity = body.severity;
    }
  }
  if (input?.location !== undefined) merged.location = input.location;
  else if (typeof body.location === "string") merged.location = body.location;
  if (input?.actionsTaken !== undefined) merged.actionsTaken = input.actionsTaken;
  else if (typeof body.actions_taken === "string") merged.actionsTaken = body.actions_taken;
  if (input?.peopleNotified !== undefined) merged.peopleNotified = input.peopleNotified;
  else if (typeof body.people_notified === "string") merged.peopleNotified = body.people_notified;
  if (input?.technique !== undefined) merged.technique = input.technique;
  else if (typeof body.technique === "string") merged.technique = body.technique;
  if (input?.durationMinutes !== undefined) merged.durationMinutes = input.durationMinutes;
  else if (typeof body.duration_minutes === "number") merged.durationMinutes = body.duration_minutes;
  if (input?.injuries !== undefined) merged.injuries = input.injuries;
  else if (typeof body.injuries === "string") merged.injuries = body.injuries;
  if (input?.debrief !== undefined) merged.debrief = input.debrief;
  else if (typeof body.debrief === "string") merged.debrief = body.debrief;
  if (input?.reportedAt !== undefined) merged.reportedAt = input.reportedAt;
  else if (typeof body.reported_at === "string") merged.reportedAt = body.reported_at;
  if (input?.returnedAt !== undefined) merged.returnedAt = input.returnedAt;
  else if (typeof body.returned_at === "string") merged.returnedAt = body.returned_at;
  if (input?.riskLevel) merged.riskLevel = input.riskLevel;
  else if (typeof body.risk_level === "string") {
    if (body.risk_level === "low" || body.risk_level === "medium" || body.risk_level === "high") {
      merged.riskLevel = body.risk_level;
    }
  }
  if (input?.agenciesNotified !== undefined) merged.agenciesNotified = input.agenciesNotified;
  else if (typeof body.agencies_notified === "string") merged.agenciesNotified = body.agencies_notified;
  if (input?.notes !== undefined) merged.notes = input.notes;
  else if (typeof body.notes === "string") merged.notes = body.notes;
  return merged;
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

function parseType(value: string): IncidentRecordType {
  if (value === "incident" || value === "physical_intervention" || value === "missing_episode") {
    return value;
  }
  throw new RecordBodyValidationError("Choose an incident type.");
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

function summaryFromBody(body: Record<string, unknown>): string {
  if (typeof body.what_happened === "string" && body.what_happened.trim()) {
    return body.what_happened.trim().slice(0, 180);
  }
  return "No summary yet.";
}

function shortRef(id: string): string {
  const hex = id.replaceAll("-", "").slice(-4).toUpperCase();
  return `INC-${hex}`;
}

function assertCareAccess(context: RequestContext) {
  if (!careRoles.has(context.role)) throw new AccessDeniedError();
}
