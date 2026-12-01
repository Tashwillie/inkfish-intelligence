// T-028. FR-REC-1.
// Missing from care: live episode protocol, police pack, return-home interview.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys, getYoungPersonSummary } from "../child/public";
import { RecordBodyValidationError, validateBody } from "./validate-body";

export const PROTOCOL_STEPS = [
  { id: "search", title: "Search the home, garden and street", timing: "Straight away" },
  { id: "call", title: "Call the young person and trusted adults", timing: "Straight away" },
  {
    id: "police",
    title: "Report to police",
    timing: "Within 15 minutes for high risk · 101 or 999",
  },
  {
    id: "manager_edt",
    title: "Tell the on-call manager and EDT",
    timing: "Immediately after police",
  },
  { id: "updates", title: "Record sightings and updates", timing: "As they come in" },
  {
    id: "safe_and_well",
    title: "Safe and well check on return",
    timing: "Offer food, warmth and a calm welcome first",
  },
  {
    id: "return_interview",
    title: "Return-home interview within 72 hours",
    timing: "Independent person",
  },
] as const;

export type ProtocolStepId = (typeof PROTOCOL_STEPS)[number]["id"];

export type MissingEpisodeRow = {
  id: string;
  ref: string;
  childId: string;
  preferredName: string;
  homeId: string;
  homeName: string;
  authorId: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  reportedAt: string;
  returnedAt: string | null;
  riskLevel: "low" | "medium" | "high" | null;
  open: boolean;
  elapsedMinutes: number | null;
  summary: string;
  currentVersion: number;
};

export type LiveLogEntry = { at: string; text: string };

export type ProtocolStepView = {
  id: ProtocolStepId;
  title: string;
  timing: string;
  done: boolean;
  doneAt: string | null;
};

export type MissingEpisodeDetail = {
  id: string;
  ref: string;
  childId: string;
  preferredName: string;
  homeId: string;
  homeName: string;
  authorId: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  reportedAt: string;
  returnedAt: string | null;
  riskLevel: "low" | "medium" | "high" | null;
  open: boolean;
  elapsedMinutes: number | null;
  body: Record<string, unknown>;
  currentVersion: number;
  protocol: readonly ProtocolStepView[];
  liveLog: readonly LiveLogEntry[];
  policePack: {
    description: string;
    lastSeenWearing: string;
    likelyPlaces: string;
    phone: string;
    riskFactors: string;
  };
  returnInterview: {
    dueAt: string | null;
    completedAt: string | null;
    by: string | null;
  };
};

export type MissingFilter = { tab?: "open" | "closed" | "all"; homeId?: string };

export type SaveMissingInput = {
  childId: string;
  occurredAt: string;
  whatHappened: string;
  reportedAt?: string;
  riskLevel?: "low" | "medium" | "high";
  description?: string;
  lastSeenWearing?: string;
  likelyPlaces?: string;
  phone?: string;
  riskFactors?: string;
  agenciesNotified?: string;
  notes?: string;
};

const careRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);

const reviewRoles = new Set(["shift_lead", "registered_manager", "responsible_individual"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const stepIds = new Set<string>(PROTOCOL_STEPS.map((step) => step.id));

export async function listMissingEpisodes(
  db: RequestDb,
  context: RequestContext,
  filter: MissingFilter = {},
): Promise<{ episodes: readonly MissingEpisodeRow[] }> {
  assertCareAccess(context);
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const homeId = filter.homeId && uuidPattern.test(filter.homeId) ? filter.homeId.toLowerCase() : null;
  const tab = filter.tab ?? "all";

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
    WHERE r.type = 'missing_episode'
      AND (${homeId}::text IS NULL OR r.home_id = ${homeId}::uuid)
    ORDER BY r.occurred_at DESC, r.id
  `;

  const episodes = rows
    .map((row) => toRow(row, keys.dataKey))
    .filter((row) => {
      if (tab === "open") return row.open;
      if (tab === "closed") return !row.open;
      return true;
    });
  return { episodes };
}

export async function getMissingEpisode(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<MissingEpisodeDetail> {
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
      AND r.type = 'missing_episode'
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  return toDetail(row, keys.dataKey);
}

export async function startMissingEpisode(
  db: RequestDb,
  context: RequestContext,
  input: SaveMissingInput,
): Promise<MissingEpisodeDetail> {
  assertCareAccess(context);
  const person = await getYoungPersonSummary(db, context, input.childId);
  const occurredAt = parseOccurredAt(input.occurredAt);
  const reportedAt = parseOccurredAt(input.reportedAt ?? input.occurredAt);
  const body = buildBody({
    whatHappened: input.whatHappened,
    reportedAt,
    riskLevel: input.riskLevel ?? "high",
    protocolDone: [],
    liveLog: [`${occurredAt}|Episode started`],
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.lastSeenWearing !== undefined ? { lastSeenWearing: input.lastSeenWearing } : {}),
    ...(input.likelyPlaces !== undefined ? { likelyPlaces: input.likelyPlaces } : {}),
    ...(input.phone !== undefined ? { phone: input.phone } : {}),
    ...(input.riskFactors !== undefined ? { riskFactors: input.riskFactors } : {}),
    ...(input.agenciesNotified !== undefined ? { agenciesNotified: input.agenciesNotified } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  });
  validateBody("missing_episode", body);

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
      'missing_episode',
      'submitted',
      ${occurredAt}::timestamptz,
      1,
      ${context.userId}::uuid
    )
  `;
  await writeVersion(db, context, id, 1, body, null);
  return getMissingEpisode(db, context, id);
}

export async function completeProtocolStep(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  stepId: string,
  note?: string,
): Promise<MissingEpisodeDetail> {
  assertCareAccess(context);
  if (!stepIds.has(stepId)) throw new RecordBodyValidationError("That protocol step is not recognised.");
  const existing = await getMissingEpisode(db, context, recordId);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("A signed episode cannot be updated.");
  }
  const done = new Set(existing.protocol.filter((step) => step.done).map((step) => step.id));
  done.add(stepId as ProtocolStepId);
  const at = new Date().toISOString();
  const liveLog = [
    ...existing.liveLog.map((entry) => `${entry.at}|${entry.text}`),
    `${at}|Protocol · ${PROTOCOL_STEPS.find((step) => step.id === stepId)?.title ?? stepId}${note?.trim() ? ` · ${note.trim()}` : ""}`,
  ];

  const nextBody: Record<string, unknown> = {
    ...existing.body,
    protocol_done: [...done],
    live_log: liveLog,
  };
  if (stepId === "safe_and_well" && !existing.body.safe_and_well_at) {
    nextBody.safe_and_well_at = at;
  }
  if (stepId === "return_interview") {
    nextBody.return_interview_at = at;
  }
  validateBody("missing_episode", nextBody);
  await bump(db, context, existing, nextBody, `Protocol step ${stepId}`);
  return getMissingEpisode(db, context, existing.id);
}

export async function addMissingUpdate(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  text: string,
): Promise<MissingEpisodeDetail> {
  assertCareAccess(context);
  const note = text.trim();
  if (!note) throw new RecordBodyValidationError("Write an update.");
  const existing = await getMissingEpisode(db, context, recordId);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("A signed episode cannot be updated.");
  }
  const at = new Date().toISOString();
  const liveLog = [...existing.liveLog.map((entry) => `${entry.at}|${entry.text}`), `${at}|${note}`];
  const done = existing.protocol.filter((step) => step.done).map((step) => step.id);
  if (!done.includes("updates")) done.push("updates");
  const nextBody = {
    ...existing.body,
    live_log: liveLog,
    protocol_done: done,
  };
  validateBody("missing_episode", nextBody);
  await bump(db, context, existing, nextBody, "Live update");
  return getMissingEpisode(db, context, existing.id);
}

export async function markChildReturned(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  input: { returnedAt?: string; note?: string },
): Promise<MissingEpisodeDetail> {
  assertCareAccess(context);
  const existing = await getMissingEpisode(db, context, recordId);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("A signed episode cannot be updated.");
  }
  const returnedAt = parseOccurredAt(input.returnedAt ?? new Date().toISOString());
  const due = new Date(Date.parse(returnedAt) + 72 * 60 * 60 * 1000).toISOString();
  const note = input.note?.trim() || "Child returned. Safe and well check started.";
  const liveLog = [
    ...existing.liveLog.map((entry) => `${entry.at}|${entry.text}`),
    `${returnedAt}|${note}`,
  ];
  const done = new Set(existing.protocol.filter((step) => step.done).map((step) => step.id));
  done.add("safe_and_well");
  const nextBody = {
    ...existing.body,
    returned_at: returnedAt,
    safe_and_well_at: returnedAt,
    return_interview_due_at: due,
    live_log: liveLog,
    protocol_done: [...done],
  };
  validateBody("missing_episode", nextBody);
  await bump(db, context, existing, nextBody, "Child returned");
  return getMissingEpisode(db, context, existing.id);
}

export async function updatePolicePack(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
  pack: {
    description?: string;
    lastSeenWearing?: string;
    likelyPlaces?: string;
    phone?: string;
    riskFactors?: string;
  },
): Promise<MissingEpisodeDetail> {
  assertCareAccess(context);
  const existing = await getMissingEpisode(db, context, recordId);
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("A signed episode cannot be updated.");
  }
  const nextBody = { ...existing.body };
  if (pack.description !== undefined) nextBody.description = pack.description.trim();
  if (pack.lastSeenWearing !== undefined) nextBody.last_seen_wearing = pack.lastSeenWearing.trim();
  if (pack.likelyPlaces !== undefined) nextBody.likely_places = pack.likelyPlaces.trim();
  if (pack.phone !== undefined) nextBody.phone = pack.phone.trim();
  if (pack.riskFactors !== undefined) nextBody.risk_factors = pack.riskFactors.trim();
  validateBody("missing_episode", nextBody);
  await bump(db, context, existing, nextBody, "Police pack updated");
  return getMissingEpisode(db, context, existing.id);
}

export async function signMissingEpisode(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<MissingEpisodeDetail> {
  assertCareAccess(context);
  if (!reviewRoles.has(context.role)) throw new AccessDeniedError();
  const existing = await getMissingEpisode(db, context, recordId);
  if (existing.open) {
    throw new RecordBodyValidationError("Mark the child as returned before you close the episode.");
  }
  if (existing.status === "signed") {
    throw new RecordBodyValidationError("This episode is already signed.");
  }
  const signedAt = new Date().toISOString();
  if (existing.status === "draft") {
    await db.$executeRaw`
      UPDATE care_record
      SET status = 'submitted', updated_at = now()
      WHERE id = ${existing.id}::uuid AND status = 'draft'
    `;
  }
  await db.$executeRaw`
    UPDATE care_record
    SET status = 'signed',
        signed_at = ${signedAt}::timestamptz,
        signed_by = ${context.userId}::uuid,
        updated_at = now()
    WHERE id = ${existing.id}::uuid
      AND status = 'submitted'
  `;
  return getMissingEpisode(db, context, existing.id);
}

async function bump(
  db: RequestDb,
  context: RequestContext,
  existing: MissingEpisodeDetail,
  body: Record<string, unknown>,
  reason: string,
) {
  const nextVersion = existing.currentVersion + 1;
  await writeVersion(db, context, existing.id, nextVersion, body, reason);
  await db.$executeRaw`
    UPDATE care_record
    SET current_version = ${nextVersion},
        status = CASE WHEN status = 'draft' THEN 'submitted' ELSE status END,
        updated_at = now()
    WHERE id = ${existing.id}::uuid
      AND status IN ('draft', 'submitted')
  `;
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
): MissingEpisodeRow {
  const body = asBody(row.body);
  const reportedAt =
    typeof body.reported_at === "string" ? body.reported_at : row.occurred_at.toISOString();
  const returnedAt = typeof body.returned_at === "string" && body.returned_at ? body.returned_at : null;
  const open = !returnedAt && row.status !== "signed";
  return {
    id: row.id,
    ref: shortRef(row.id),
    childId: row.child_id,
    preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), dataKey),
    homeId: row.home_id,
    homeName: row.home_name,
    authorId: row.author_id,
    status: row.status as MissingEpisodeRow["status"],
    occurredAt: row.occurred_at.toISOString(),
    reportedAt,
    returnedAt,
    riskLevel: riskFrom(body),
    open,
    elapsedMinutes: open ? minutesSince(reportedAt) : null,
    summary: typeof body.what_happened === "string" ? body.what_happened.slice(0, 180) : "No summary yet.",
    currentVersion: row.current_version,
  };
}

function toDetail(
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
): MissingEpisodeDetail {
  const base = toRow(row, dataKey);
  const body = asBody(row.body);
  const done = Array.isArray(body.protocol_done)
    ? body.protocol_done.filter((value): value is string => typeof value === "string")
    : [];
  const doneSet = new Set(done);
  const liveLog = parseLiveLog(body.live_log);
  return {
    ...base,
    body,
    protocol: PROTOCOL_STEPS.map((step) => ({
      id: step.id,
      title: step.title,
      timing: step.timing,
      done: doneSet.has(step.id),
      doneAt: liveLog.find((entry) => entry.text.toLowerCase().includes(step.title.toLowerCase()))?.at ?? null,
    })),
    liveLog,
    policePack: {
      description: stringField(body.description),
      lastSeenWearing: stringField(body.last_seen_wearing),
      likelyPlaces: stringField(body.likely_places),
      phone: stringField(body.phone),
      riskFactors: stringField(body.risk_factors),
    },
    returnInterview: {
      dueAt: stringField(body.return_interview_due_at) || null,
      completedAt: stringField(body.return_interview_at) || null,
      by: stringField(body.return_interview_by) || null,
    },
  };
}

function buildBody(input: {
  whatHappened: string;
  reportedAt: string;
  riskLevel: "low" | "medium" | "high";
  description?: string;
  lastSeenWearing?: string;
  likelyPlaces?: string;
  phone?: string;
  riskFactors?: string;
  agenciesNotified?: string;
  notes?: string;
  protocolDone: string[];
  liveLog: string[];
}): Record<string, unknown> {
  const body: Record<string, unknown> = {
    what_happened: input.whatHappened.trim(),
    reported_at: input.reportedAt,
    risk_level: input.riskLevel,
    protocol_done: input.protocolDone,
    live_log: input.liveLog,
  };
  if (input.description?.trim()) body.description = input.description.trim();
  if (input.lastSeenWearing?.trim()) body.last_seen_wearing = input.lastSeenWearing.trim();
  if (input.likelyPlaces?.trim()) body.likely_places = input.likelyPlaces.trim();
  if (input.phone?.trim()) body.phone = input.phone.trim();
  if (input.riskFactors?.trim()) body.risk_factors = input.riskFactors.trim();
  if (input.agenciesNotified?.trim()) body.agencies_notified = input.agenciesNotified.trim();
  if (input.notes?.trim()) body.notes = input.notes.trim();
  return body;
}

function parseLiveLog(value: unknown): LiveLogEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (typeof entry !== "string" || !entry.includes("|")) return [];
    const pipe = entry.indexOf("|");
    return [{ at: entry.slice(0, pipe), text: entry.slice(pipe + 1) }];
  });
}

function riskFrom(body: Record<string, unknown>): "low" | "medium" | "high" | null {
  if (body.risk_level === "low" || body.risk_level === "medium" || body.risk_level === "high") {
    return body.risk_level;
  }
  return null;
}

function minutesSince(iso: string): number {
  const start = Date.parse(iso);
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.round((Date.now() - start) / 60_000));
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

function stringField(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function shortRef(id: string): string {
  return `MIS-${id.replaceAll("-", "").slice(-4).toUpperCase()}`;
}

function assertCareAccess(context: RequestContext) {
  if (!careRoles.has(context.role)) throw new AccessDeniedError();
}
