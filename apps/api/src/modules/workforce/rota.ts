// T-043. FR-WF-1 / I5. Rota week board, leave requests, and rota CSV import.
// No optimisation or payroll. CSV columns: email,home,starts_at,ends_at.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export type RotaShiftRow = {
  id: string;
  homeId: string;
  homeName: string;
  staffId: string;
  staffName: string;
  startsAt: string;
  endsAt: string;
  source: string;
  dayKey: string;
  hours: number;
};

export type LeaveRow = {
  id: string;
  staffId: string;
  staffName: string;
  startsOn: string;
  endsOn: string;
  status: string;
  reason: string | null;
  decidedAt: string | null;
};

export type RotaBoard = {
  weekStart: string;
  weekEnd: string;
  homeId: string | null;
  shifts: readonly RotaShiftRow[];
  leave: readonly LeaveRow[];
  figures: {
    shiftsThisWeek: number;
    hoursThisWeek: number;
    leaveOpen: number;
    leaveInWeek: number;
  };
  staffOptions: readonly { id: string; name: string; email: string }[];
  homeOptions: readonly { id: string; name: string }[];
  days: readonly string[];
};

export type CreateShiftInput = {
  homeId: string;
  staffId: string;
  startsAt: string;
  endsAt: string;
};

export type CreateLeaveInput = {
  staffId: string;
  startsOn: string;
  endsOn: string;
  reason?: string;
};

export type RotaImportReport = {
  accepted: number;
  rejected: number;
  written: boolean;
  rows: readonly {
    line: number;
    ok: boolean;
    message: string;
    email?: string;
    home?: string;
    startsAt?: string;
    endsAt?: string;
  }[];
};

export class RotaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RotaValidationError";
  }
}

const managerRoles = new Set(["registered_manager", "responsible_individual"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listRotaBoard(
  db: RequestDb,
  context: RequestContext,
  filter: { weekStart?: string; homeId?: string } = {},
): Promise<RotaBoard> {
  assertManager(context);
  const weekStart = resolveWeekStart(filter.weekStart);
  const weekEnd = addDays(weekStart, 6);
  const rangeStart = `${weekStart}T00:00:00.000Z`;
  const rangeEnd = `${addDays(weekStart, 7)}T00:00:00.000Z`;
  const homeId = filter.homeId && uuidPattern.test(filter.homeId) ? filter.homeId.toLowerCase() : null;

  const shifts = await db.$queryRaw<
    Array<{
      id: string;
      home_id: string;
      home_name: string;
      staff_id: string;
      staff_name: string;
      starts_at: Date;
      ends_at: Date;
      source: string;
    }>
  >`
    SELECT
      s.id::text,
      s.home_id::text,
      h.name AS home_name,
      s.staff_id::text,
      u.name AS staff_name,
      s.starts_at,
      s.ends_at,
      s.source
    FROM staff_shift AS s
    JOIN home AS h ON h.id = s.home_id
    JOIN staff_member AS sm ON sm.id = s.staff_id
    JOIN app_user AS u ON u.id = sm.user_id
    WHERE s.starts_at >= ${rangeStart}::timestamptz
      AND s.starts_at < ${rangeEnd}::timestamptz
      AND (
        ${homeId}::text IS NULL
        OR s.home_id = ${homeId}::uuid
      )
    ORDER BY s.starts_at, u.name, s.id
  `;

  const leave = await db.$queryRaw<
    Array<{
      id: string;
      staff_id: string;
      staff_name: string;
      starts_on: Date;
      ends_on: Date;
      status: string;
      reason: string | null;
      decided_at: Date | null;
    }>
  >`
    SELECT
      l.id::text,
      l.staff_id::text,
      u.name AS staff_name,
      l.starts_on,
      l.ends_on,
      l.status,
      l.reason,
      l.decided_at
    FROM leave_request AS l
    JOIN staff_member AS sm ON sm.id = l.staff_id
    JOIN app_user AS u ON u.id = sm.user_id
    WHERE l.ends_on >= ${weekStart}::date
      AND l.starts_on <= ${weekEnd}::date
    ORDER BY l.starts_on, u.name, l.id
  `;

  const shiftRows: RotaShiftRow[] = shifts.map((row) => {
    const startsAt = row.starts_at.toISOString();
    const endsAt = row.ends_at.toISOString();
    return {
      id: row.id,
      homeId: row.home_id,
      homeName: row.home_name,
      staffId: row.staff_id,
      staffName: row.staff_name,
      startsAt,
      endsAt,
      source: row.source,
      dayKey: dateOnlyInLondon(row.starts_at),
      hours: hoursBetween(row.starts_at, row.ends_at),
    };
  });

  const leaveRows: LeaveRow[] = leave.map((row) => ({
    id: row.id,
    staffId: row.staff_id,
    staffName: row.staff_name,
    startsOn: dateOnly(row.starts_on),
    endsOn: dateOnly(row.ends_on),
    status: row.status,
    reason: row.reason,
    decidedAt: row.decided_at ? row.decided_at.toISOString() : null,
  }));

  const staffOptions = await db.$queryRaw<Array<{ id: string; name: string; email: string }>>`
    SELECT sm.id::text, u.name, u.email
    FROM staff_member AS sm
    JOIN app_user AS u ON u.id = sm.user_id
    WHERE sm.leave_date IS NULL
    ORDER BY u.name, sm.id
  `;
  const homeOptions = await db.$queryRaw<Array<{ id: string; name: string }>>`
    SELECT id::text, name FROM home ORDER BY name, id
  `;

  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const hoursThisWeek = Math.round(shiftRows.reduce((sum, row) => sum + row.hours, 0) * 10) / 10;

  return {
    weekStart,
    weekEnd,
    homeId,
    shifts: shiftRows,
    leave: leaveRows,
    figures: {
      shiftsThisWeek: shiftRows.length,
      hoursThisWeek,
      leaveOpen: leaveRows.filter((row) => row.status === "submitted").length,
      leaveInWeek: leaveRows.length,
    },
    staffOptions,
    homeOptions,
    days,
  };
}

export async function createShift(
  db: RequestDb,
  context: RequestContext,
  input: CreateShiftInput,
): Promise<RotaShiftRow> {
  assertManager(context);
  const homeId = requireUuid(input.homeId, "Choose a home.");
  const staffId = requireUuid(input.staffId, "Choose a staff member.");
  const startsAt = requireDateTime(input.startsAt, "Enter when the shift starts.");
  const endsAt = requireDateTime(input.endsAt, "Enter when the shift ends.");
  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    throw new RotaValidationError("The shift must end after it starts.");
  }
  await assertStaffVisible(db, staffId);
  await assertHomeVisible(db, homeId);

  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO staff_shift (
      id, tenant_id, home_id, staff_id, starts_at, ends_at, source, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${homeId}::uuid,
      ${staffId}::uuid,
      ${startsAt}::timestamptz,
      ${endsAt}::timestamptz,
      'manual',
      ${context.userId}::uuid
    )
  `;

  const board = await listRotaBoard(db, context, {
    weekStart: dateOnlyInLondon(new Date(startsAt)),
    homeId,
  });
  const created = board.shifts.find((row) => row.id === id);
  if (!created) throw new RotaValidationError("The shift was saved but could not be reloaded.");
  return created;
}

export async function createLeaveRequest(
  db: RequestDb,
  context: RequestContext,
  input: CreateLeaveInput,
): Promise<LeaveRow> {
  assertManager(context);
  const staffId = requireUuid(input.staffId, "Choose a staff member.");
  const startsOn = requireDate(input.startsOn, "Enter the leave start date.");
  const endsOn = requireDate(input.endsOn, "Enter the leave end date.");
  if (endsOn < startsOn) throw new RotaValidationError("Leave must end on or after the start date.");
  const reason = input.reason?.trim() ? input.reason.trim().slice(0, 2000) : null;
  await assertStaffVisible(db, staffId);

  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO leave_request (
      id, tenant_id, staff_id, starts_on, ends_on, status, reason, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${staffId}::uuid,
      ${startsOn}::date,
      ${endsOn}::date,
      'submitted',
      ${reason},
      ${context.userId}::uuid
    )
  `;

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      staff_id: string;
      staff_name: string;
      starts_on: Date;
      ends_on: Date;
      status: string;
      reason: string | null;
      decided_at: Date | null;
    }>
  >`
    SELECT
      l.id::text,
      l.staff_id::text,
      u.name AS staff_name,
      l.starts_on,
      l.ends_on,
      l.status,
      l.reason,
      l.decided_at
    FROM leave_request AS l
    JOIN staff_member AS sm ON sm.id = l.staff_id
    JOIN app_user AS u ON u.id = sm.user_id
    WHERE l.id = ${id}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new RotaValidationError("The leave request was saved but could not be reloaded.");
  return {
    id: row.id,
    staffId: row.staff_id,
    staffName: row.staff_name,
    startsOn: dateOnly(row.starts_on),
    endsOn: dateOnly(row.ends_on),
    status: row.status,
    reason: row.reason,
    decidedAt: row.decided_at ? row.decided_at.toISOString() : null,
  };
}

export async function decideLeaveRequest(
  db: RequestDb,
  context: RequestContext,
  leaveId: string,
  decision: "approved" | "rejected" | "cancelled",
): Promise<LeaveRow> {
  assertManager(context);
  if (!uuidPattern.test(leaveId)) throw new AccessDeniedError();

  const existing = await db.$queryRaw<Array<{ id: string; status: string }>>`
    SELECT id::text, status FROM leave_request WHERE id = ${leaveId.toLowerCase()}::uuid LIMIT 1
  `;
  if (!existing[0]) throw new AccessDeniedError();
  if (existing[0].status !== "submitted" && decision !== "cancelled") {
    throw new RotaValidationError("Only submitted leave can be approved or rejected.");
  }

  await db.$executeRaw`
    UPDATE leave_request
    SET
      status = ${decision},
      decided_at = now(),
      decided_by = ${context.userId}::uuid,
      updated_at = now()
    WHERE id = ${leaveId.toLowerCase()}::uuid
  `;

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      staff_id: string;
      staff_name: string;
      starts_on: Date;
      ends_on: Date;
      status: string;
      reason: string | null;
      decided_at: Date | null;
    }>
  >`
    SELECT
      l.id::text,
      l.staff_id::text,
      u.name AS staff_name,
      l.starts_on,
      l.ends_on,
      l.status,
      l.reason,
      l.decided_at
    FROM leave_request AS l
    JOIN staff_member AS sm ON sm.id = l.staff_id
    JOIN app_user AS u ON u.id = sm.user_id
    WHERE l.id = ${leaveId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  return {
    id: row.id,
    staffId: row.staff_id,
    staffName: row.staff_name,
    startsOn: dateOnly(row.starts_on),
    endsOn: dateOnly(row.ends_on),
    status: row.status,
    reason: row.reason,
    decidedAt: row.decided_at ? row.decided_at.toISOString() : null,
  };
}

/** I5 rota CSV. Nothing is written unless every data row validates. */
export async function importRotaCsv(
  db: RequestDb,
  context: RequestContext,
  csvText: string,
): Promise<RotaImportReport> {
  assertManager(context);
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) throw new RotaValidationError("Paste a CSV with a header and at least one row.");

  const header = splitCsvLine(lines[0]!).map((cell) => cell.toLowerCase());
  const emailIdx = header.indexOf("email");
  const homeIdx = header.indexOf("home");
  const startsIdx = header.indexOf("starts_at");
  const endsIdx = header.indexOf("ends_at");
  if (emailIdx < 0 || homeIdx < 0 || startsIdx < 0 || endsIdx < 0) {
    throw new RotaValidationError("CSV header must be: email,home,starts_at,ends_at");
  }

  const staff = await db.$queryRaw<Array<{ id: string; email: string }>>`
    SELECT sm.id::text, lower(u.email) AS email
    FROM staff_member AS sm
    JOIN app_user AS u ON u.id = sm.user_id
    WHERE sm.leave_date IS NULL
  `;
  const homes = await db.$queryRaw<Array<{ id: string; name: string }>>`
    SELECT id::text, lower(name) AS name FROM home
  `;
  const staffByEmail = new Map(staff.map((row) => [row.email, row.id]));
  const homeByName = new Map(homes.map((row) => [row.name, row.id]));
  const homeById = new Map(homes.map((row) => [row.id, row.id]));

  type Prepared = {
    line: number;
    staffId: string;
    homeId: string;
    startsAt: string;
    endsAt: string;
    email: string;
    home: string;
  };
  const prepared: Prepared[] = [];
  const reportRows: RotaImportReport["rows"][number][] = [];

  for (let index = 1; index < lines.length; index += 1) {
    const lineNo = index + 1;
    const cells = splitCsvLine(lines[index]!);
    const email = (cells[emailIdx] ?? "").trim().toLowerCase();
    const homeRaw = (cells[homeIdx] ?? "").trim();
    const startsRaw = (cells[startsIdx] ?? "").trim();
    const endsRaw = (cells[endsIdx] ?? "").trim();
    const staffId = staffByEmail.get(email);
    const homeId =
      (uuidPattern.test(homeRaw) ? homeById.get(homeRaw.toLowerCase()) : undefined) ??
      homeByName.get(homeRaw.toLowerCase());

    if (!email || !homeRaw || !startsRaw || !endsRaw) {
      reportRows.push({
        line: lineNo,
        ok: false,
        message: "Every column is required.",
        email,
        home: homeRaw,
        startsAt: startsRaw,
        endsAt: endsRaw,
      });
      continue;
    }
    if (!staffId) {
      reportRows.push({
        line: lineNo,
        ok: false,
        message: "No staff member matches that email.",
        email,
        home: homeRaw,
        startsAt: startsRaw,
        endsAt: endsRaw,
      });
      continue;
    }
    if (!homeId) {
      reportRows.push({
        line: lineNo,
        ok: false,
        message: "No home matches that name or id.",
        email,
        home: homeRaw,
        startsAt: startsRaw,
        endsAt: endsRaw,
      });
      continue;
    }
    let startsAt: string;
    let endsAt: string;
    try {
      startsAt = requireDateTime(startsRaw, "Invalid starts_at.");
      endsAt = requireDateTime(endsRaw, "Invalid ends_at.");
    } catch (error) {
      reportRows.push({
        line: lineNo,
        ok: false,
        message: error instanceof Error ? error.message : "Invalid timestamps.",
        email,
        home: homeRaw,
        startsAt: startsRaw,
        endsAt: endsRaw,
      });
      continue;
    }
    if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      reportRows.push({
        line: lineNo,
        ok: false,
        message: "ends_at must be after starts_at.",
        email,
        home: homeRaw,
        startsAt,
        endsAt,
      });
      continue;
    }
    prepared.push({ line: lineNo, staffId, homeId, startsAt, endsAt, email, home: homeRaw });
    reportRows.push({
      line: lineNo,
      ok: true,
      message: "Ready to import.",
      email,
      home: homeRaw,
      startsAt,
      endsAt,
    });
  }

  const rejected = reportRows.filter((row) => !row.ok).length;
  const accepted = reportRows.filter((row) => row.ok).length;
  if (rejected > 0 || accepted === 0) {
    return { accepted, rejected: rejected || (accepted === 0 ? 1 : 0), written: false, rows: reportRows };
  }

  for (const row of prepared) {
    await db.$executeRaw`
      INSERT INTO staff_shift (
        id, tenant_id, home_id, staff_id, starts_at, ends_at, source, created_by
      ) VALUES (
        ${randomUUID()}::uuid,
        ${context.tenantId}::uuid,
        ${row.homeId}::uuid,
        ${row.staffId}::uuid,
        ${row.startsAt}::timestamptz,
        ${row.endsAt}::timestamptz,
        'csv',
        ${context.userId}::uuid
      )
    `;
  }

  return { accepted, rejected: 0, written: true, rows: reportRows };
}

function assertManager(context: RequestContext) {
  if (!managerRoles.has(context.role)) throw new AccessDeniedError();
}

async function assertStaffVisible(db: RequestDb, staffId: string) {
  const rows = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text FROM staff_member WHERE id = ${staffId}::uuid LIMIT 1
  `;
  if (!rows[0]) throw new RotaValidationError("That staff member is not in your homes.");
}

async function assertHomeVisible(db: RequestDb, homeId: string) {
  const rows = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text FROM home WHERE id = ${homeId}::uuid LIMIT 1
  `;
  if (!rows[0]) throw new RotaValidationError("That home is not in your organisation.");
}

function requireUuid(value: string, message: string): string {
  if (!uuidPattern.test(value)) throw new RotaValidationError(message);
  return value.toLowerCase();
}

function requireDate(value: string, message: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RotaValidationError(message);
  const date = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw new RotaValidationError(message);
  return value;
}

function requireDateTime(value: string, message: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new RotaValidationError(message);
  return date.toISOString();
}

function resolveWeekStart(value?: string): string {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return mondayOnOrBefore(value);
  }
  return mondayOnOrBefore(startOfLocalDay());
}

function mondayOnOrBefore(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  const day = date.getUTCDay(); // 0 Sun … 6 Sat
  const offset = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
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

function dateOnly(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function dateOnlyInLondon(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "2026";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function hoursBetween(start: Date, end: Date): number {
  return Math.round(((end.getTime() - start.getTime()) / 3_600_000) * 10) / 10;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}
