// T-042. FR-WF-1. Supervision schedule and encrypted notes (DECISION-7).

import { randomUUID } from "node:crypto";
import { decryptUtf8, encryptUtf8, ensureTenantFieldKeys } from "../child/public";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export type SupervisionNotes = {
  wellbeing: string;
  practice: string;
  safeguarding: string;
  learning: string;
  actions: string;
};

export type SupervisionScheduleRow = {
  staffId: string;
  staffName: string;
  supervisorId: string;
  supervisorName: string;
  latestId: string | null;
  lastHeldAt: string | null;
  nextDue: string | null;
  bookedLabel: string;
  status: "in_date" | "overdue" | "not_booked";
  statusLabel: string;
  hasNotes: boolean;
};

export type SupervisionRecord = {
  id: string;
  staffId: string;
  staffName: string;
  supervisorId: string;
  supervisorName: string;
  heldAt: string | null;
  nextDue: string;
  notes: SupervisionNotes | null;
  hasNotes: boolean;
};

export type SupervisionBoard = {
  schedule: readonly SupervisionScheduleRow[];
  figures: {
    inDate: number;
    overdue: number;
    dueIn14Days: number;
    staffCovered: number;
  };
  records: readonly SupervisionRecord[];
  staffOptions: readonly { id: string; name: string }[];
  supervisorOptions: readonly { id: string; name: string }[];
};

export type SaveSupervisionInput = {
  staffId: string;
  supervisorId: string;
  nextDue: string;
  heldAt?: string | null;
  notes?: Partial<SupervisionNotes> | null;
};

export type UpdateSupervisionNotesInput = {
  heldAt?: string | null;
  nextDue?: string;
  notes: Partial<SupervisionNotes>;
};

export class SupervisionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupervisionValidationError";
  }
}

const managerRoles = new Set(["registered_manager", "responsible_individual"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const emptyNotes = (): SupervisionNotes => ({
  wellbeing: "",
  practice: "",
  safeguarding: "",
  learning: "",
  actions: "",
});

export async function listSupervisionBoard(
  db: RequestDb,
  context: RequestContext,
): Promise<SupervisionBoard> {
  assertManager(context);
  const today = startOfLocalDay();
  const in14 = addDays(today, 14);

  const staff = await db.$queryRaw<
    Array<{ id: string; name: string; leave_date: Date | null }>
  >`
    SELECT sm.id::text, u.name, sm.leave_date
    FROM staff_member AS sm
    JOIN app_user AS u ON u.id = sm.user_id
    WHERE sm.leave_date IS NULL
    ORDER BY u.name, sm.id
  `;

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      staff_id: string;
      staff_name: string;
      supervisor_id: string;
      supervisor_name: string;
      held_at: Date | null;
      next_due: Date;
      has_notes: boolean;
    }>
  >`
    SELECT
      s.id::text,
      s.staff_id::text,
      staff_user.name AS staff_name,
      s.supervisor_id::text,
      supervisor_user.name AS supervisor_name,
      s.held_at,
      s.next_due,
      (s.notes_enc IS NOT NULL) AS has_notes
    FROM supervision AS s
    JOIN staff_member AS staff ON staff.id = s.staff_id
    JOIN app_user AS staff_user ON staff_user.id = staff.user_id
    JOIN staff_member AS supervisor ON supervisor.id = s.supervisor_id
    JOIN app_user AS supervisor_user ON supervisor_user.id = supervisor.user_id
    ORDER BY s.next_due ASC, s.id
  `;

  const latestByStaff = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const existing = latestByStaff.get(row.staff_id);
    if (!existing) {
      latestByStaff.set(row.staff_id, row);
      continue;
    }
    // Prefer the soonest open/next due; if tied, keep first.
    const existingDue = dateOnly(existing.next_due);
    const nextDue = dateOnly(row.next_due);
    if (nextDue < existingDue) latestByStaff.set(row.staff_id, row);
  }

  const schedule: SupervisionScheduleRow[] = staff.map((person) => {
    const latest = latestByStaff.get(person.id);
    if (!latest) {
      return {
        staffId: person.id,
        staffName: person.name,
        supervisorId: "",
        supervisorName: "—",
        latestId: null,
        lastHeldAt: null,
        nextDue: null,
        bookedLabel: "Not booked",
        status: "not_booked",
        statusLabel: "Not booked",
        hasNotes: false,
      };
    }
    const due = dateOnly(latest.next_due);
    const overdue = due < today;
    return {
      staffId: person.id,
      staffName: latest.staff_name,
      supervisorId: latest.supervisor_id,
      supervisorName: latest.supervisor_name,
      latestId: latest.id,
      lastHeldAt: latest.held_at ? latest.held_at.toISOString() : null,
      nextDue: due,
      bookedLabel: latest.held_at ? (overdue ? "To book" : formatDate(due)) : formatDate(due),
      status: overdue ? "overdue" : "in_date",
      statusLabel: overdue ? `Overdue ${daysBetween(due, today)}d` : "In date",
      hasNotes: latest.has_notes,
    };
  });

  const figures = {
    inDate: schedule.filter((row) => row.status === "in_date").length,
    overdue: schedule.filter((row) => row.status === "overdue").length,
    dueIn14Days: schedule.filter(
      (row) => row.nextDue && row.nextDue >= today && row.nextDue <= in14,
    ).length,
    staffCovered: schedule.filter((row) => row.latestId).length,
  };

  const records: SupervisionRecord[] = rows
    .filter((row) => row.held_at)
    .sort((left, right) => (right.held_at?.getTime() ?? 0) - (left.held_at?.getTime() ?? 0))
    .slice(0, 20)
    .map((row) => ({
      id: row.id,
      staffId: row.staff_id,
      staffName: row.staff_name,
      supervisorId: row.supervisor_id,
      supervisorName: row.supervisor_name,
      heldAt: row.held_at ? row.held_at.toISOString() : null,
      nextDue: dateOnly(row.next_due),
      notes: null,
      hasNotes: row.has_notes,
    }));

  const options = staff.map((person) => ({ id: person.id, name: person.name }));
  return {
    schedule,
    figures,
    records,
    staffOptions: options,
    supervisorOptions: options,
  };
}

export async function getSupervision(
  db: RequestDb,
  context: RequestContext,
  supervisionId: string,
): Promise<SupervisionRecord> {
  assertManager(context);
  if (!uuidPattern.test(supervisionId)) throw new AccessDeniedError();

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      staff_id: string;
      staff_name: string;
      supervisor_id: string;
      supervisor_name: string;
      held_at: Date | null;
      next_due: Date;
      notes_enc: Buffer | null;
    }>
  >`
    SELECT
      s.id::text,
      s.staff_id::text,
      staff_user.name AS staff_name,
      s.supervisor_id::text,
      supervisor_user.name AS supervisor_name,
      s.held_at,
      s.next_due,
      s.notes_enc
    FROM supervision AS s
    JOIN staff_member AS staff ON staff.id = s.staff_id
    JOIN app_user AS staff_user ON staff_user.id = staff.user_id
    JOIN staff_member AS supervisor ON supervisor.id = s.supervisor_id
    JOIN app_user AS supervisor_user ON supervisor_user.id = supervisor.user_id
    WHERE s.id = ${supervisionId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();

  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  return {
    id: row.id,
    staffId: row.staff_id,
    staffName: row.staff_name,
    supervisorId: row.supervisor_id,
    supervisorName: row.supervisor_name,
    heldAt: row.held_at ? row.held_at.toISOString() : null,
    nextDue: dateOnly(row.next_due),
    notes: row.notes_enc ? decodeNotes(decryptUtf8(Buffer.from(row.notes_enc), keys.dataKey)) : emptyNotes(),
    hasNotes: Boolean(row.notes_enc),
  };
}

export async function createSupervision(
  db: RequestDb,
  context: RequestContext,
  input: SaveSupervisionInput,
): Promise<SupervisionRecord> {
  assertManager(context);
  const staffId = requireUuid(input.staffId, "Choose the staff member.");
  const supervisorId = requireUuid(input.supervisorId, "Choose the supervisor.");
  if (staffId === supervisorId) {
    throw new SupervisionValidationError("The supervisor must be a different person.");
  }
  const nextDue = requireDate(input.nextDue, "Enter the next due date.");
  const heldAt = input.heldAt === undefined || input.heldAt === null || input.heldAt === ""
    ? null
    : requireDateTime(input.heldAt, "Enter when supervision was held.");

  await assertStaffVisible(db, staffId);
  await assertStaffVisible(db, supervisorId);

  const id = randomUUID();
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const notesPayload = input.notes ? encodeNotes(mergeNotes(emptyNotes(), input.notes)) : null;
  const notesEnc = notesPayload ? encryptUtf8(notesPayload, keys.dataKey) : null;

  await db.$executeRaw`
    INSERT INTO supervision (
      id, tenant_id, staff_id, supervisor_id, held_at, next_due, notes_enc, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${staffId}::uuid,
      ${supervisorId}::uuid,
      ${heldAt}::timestamptz,
      ${nextDue}::date,
      ${notesEnc},
      ${context.userId}::uuid
    )
  `;

  return getSupervision(db, context, id);
}

export async function updateSupervisionNotes(
  db: RequestDb,
  context: RequestContext,
  supervisionId: string,
  input: UpdateSupervisionNotesInput,
): Promise<SupervisionRecord> {
  assertManager(context);
  if (!uuidPattern.test(supervisionId)) throw new AccessDeniedError();

  const existing = await getSupervision(db, context, supervisionId);
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const merged = mergeNotes(existing.notes ?? emptyNotes(), input.notes);
  const notesEnc = encryptUtf8(encodeNotes(merged), keys.dataKey);
  const nextDue = input.nextDue ? requireDate(input.nextDue, "Enter the next due date.") : existing.nextDue;
  const heldAt =
    input.heldAt === undefined
      ? existing.heldAt
      : input.heldAt === null || input.heldAt === ""
        ? null
        : requireDateTime(input.heldAt, "Enter when supervision was held.");

  await db.$executeRaw`
    UPDATE supervision
    SET
      notes_enc = ${notesEnc},
      next_due = ${nextDue}::date,
      held_at = ${heldAt}::timestamptz,
      updated_at = now()
    WHERE id = ${supervisionId.toLowerCase()}::uuid
  `;

  return getSupervision(db, context, supervisionId);
}

function assertManager(context: RequestContext) {
  if (!managerRoles.has(context.role)) throw new AccessDeniedError();
}

async function assertStaffVisible(db: RequestDb, staffId: string) {
  const rows = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text FROM staff_member WHERE id = ${staffId}::uuid LIMIT 1
  `;
  if (!rows[0]) throw new SupervisionValidationError("That staff member is not in your homes.");
}

function requireUuid(value: string, message: string): string {
  if (!uuidPattern.test(value)) throw new SupervisionValidationError(message);
  return value.toLowerCase();
}

function requireDate(value: string, message: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new SupervisionValidationError(message);
  const date = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw new SupervisionValidationError(message);
  return value;
}

function requireDateTime(value: string, message: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new SupervisionValidationError(message);
  return date.toISOString();
}

function mergeNotes(base: SupervisionNotes, patch: Partial<SupervisionNotes>): SupervisionNotes {
  return {
    wellbeing: typeof patch.wellbeing === "string" ? patch.wellbeing.trim() : base.wellbeing,
    practice: typeof patch.practice === "string" ? patch.practice.trim() : base.practice,
    safeguarding: typeof patch.safeguarding === "string" ? patch.safeguarding.trim() : base.safeguarding,
    learning: typeof patch.learning === "string" ? patch.learning.trim() : base.learning,
    actions: typeof patch.actions === "string" ? patch.actions.trim() : base.actions,
  };
}

function encodeNotes(notes: SupervisionNotes): string {
  return JSON.stringify(notes);
}

function decodeNotes(raw: string): SupervisionNotes {
  try {
    const parsed = JSON.parse(raw) as Partial<SupervisionNotes>;
    return mergeNotes(emptyNotes(), parsed);
  } catch {
    return { ...emptyNotes(), wellbeing: raw };
  }
}

function dateOnly(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function startOfLocalDay(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value ?? "2026";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  const start = new Date(`${from}T12:00:00.000Z`).getTime();
  const end = new Date(`${to}T12:00:00.000Z`).getTime();
  return Math.round((end - start) / 86_400_000);
}

function formatDate(value: string): string {
  const date = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
