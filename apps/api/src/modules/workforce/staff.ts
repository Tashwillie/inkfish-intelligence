// T-041. FR-WF-1. Staff list and profile from live workforce tables — no invented training %.

import { roleLabels, type MvpRole } from "@inkfish/shared";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export type StaffListRow = {
  id: string;
  userId: string;
  name: string;
  role: string;
  roleLabel: string;
  homeIds: readonly string[];
  homeNames: readonly string[];
  startDate: string;
  leaveDate: string | null;
  status: "in_post" | "leaver";
  dbsIssueDate: string | null;
  dbsUpdateService: boolean;
  dbsLabel: string;
  qualificationSummary: string;
  supervisionDue: string | null;
  supervisionLabel: string;
};

export type StaffExpiringItem = {
  kind: "qualification" | "supervision" | "dbs";
  staffId: string;
  staffName: string;
  label: string;
  dueOn: string;
  daysLeft: number;
};

export type StaffList = {
  people: readonly StaffListRow[];
  figures: {
    inPost: number;
    leavers: number;
    dbsInDate: number;
    level3OrAbove: number;
    supervisionInDate: number;
  };
  expiring: readonly StaffExpiringItem[];
};

export type StaffQualification = {
  id: string;
  type: string;
  status: string;
  dueBy: string | null;
  achievedAt: string | null;
  evidenceFile: string | null;
};

export type StaffSupervisionSummary = {
  id: string;
  supervisorName: string;
  heldAt: string | null;
  nextDue: string;
};

export type StaffProfile = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  homeIds: readonly string[];
  homeNames: readonly string[];
  startDate: string;
  leaveDate: string | null;
  status: "in_post" | "leaver";
  dbsIssueDate: string | null;
  dbsUpdateService: boolean;
  dbsLabel: string;
  qualifications: readonly StaffQualification[];
  supervisions: readonly StaffSupervisionSummary[];
};

const managerRoles = new Set(["registered_manager", "responsible_individual"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listStaff(
  db: RequestDb,
  context: RequestContext,
  filter: { status?: string; homeId?: string } = {},
): Promise<StaffList> {
  assertManager(context);
  const status = filter.status === "leavers" || filter.status === "all" ? filter.status : "in_post";
  const homeId = filter.homeId && uuidPattern.test(filter.homeId) ? filter.homeId.toLowerCase() : null;

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      user_id: string;
      name: string;
      role: string;
      home_ids: string[];
      start_date: Date;
      leave_date: Date | null;
      dbs_issue_date: Date | null;
      dbs_update_service: boolean;
    }>
  >`
    SELECT
      sm.id::text,
      sm.user_id::text,
      u.name,
      sm.role,
      sm.home_ids::text[],
      sm.start_date,
      sm.leave_date,
      sm.dbs_issue_date,
      sm.dbs_update_service
    FROM staff_member AS sm
    JOIN app_user AS u ON u.id = sm.user_id
    WHERE (
      ${status}::text = 'all'
      OR (${status}::text = 'in_post' AND sm.leave_date IS NULL)
      OR (${status}::text = 'leavers' AND sm.leave_date IS NOT NULL)
    )
    AND (
      ${homeId}::text IS NULL
      OR ${homeId}::uuid = ANY (sm.home_ids)
    )
    ORDER BY u.name, sm.id
  `;

  const staffIds = rows.map((row) => row.id);
  const quals = staffIds.length
    ? await db.$queryRaw<
        Array<{ staff_id: string; type: string; status: string; due_by: Date | null }>
      >`
        SELECT staff_id::text, type, status, due_by
        FROM qualification
        WHERE staff_id = ANY (${staffIds}::uuid[])
      `
    : [];
  const supervisions = staffIds.length
    ? await db.$queryRaw<Array<{ staff_id: string; next_due: Date }>>`
        SELECT DISTINCT ON (staff_id)
          staff_id::text,
          next_due
        FROM supervision
        WHERE staff_id = ANY (${staffIds}::uuid[])
        ORDER BY staff_id, next_due ASC, id
      `
    : [];

  const homeNames = await homeNameMap(db, rows.flatMap((row) => row.home_ids));
  const today = startOfLocalDay();
  const in30 = addDays(today, 30);

  const people: StaffListRow[] = rows.map((row) => {
    const personQuals = quals.filter((item) => item.staff_id === row.id);
    const nextSupervision = supervisions.find((item) => item.staff_id === row.id)?.next_due ?? null;
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      role: row.role,
      roleLabel: labelRole(row.role),
      homeIds: row.home_ids,
      homeNames: row.home_ids.map((id) => homeNames.get(id) ?? "Home"),
      startDate: dateOnly(row.start_date),
      leaveDate: row.leave_date ? dateOnly(row.leave_date) : null,
      status: row.leave_date ? "leaver" : "in_post",
      dbsIssueDate: row.dbs_issue_date ? dateOnly(row.dbs_issue_date) : null,
      dbsUpdateService: row.dbs_update_service,
      dbsLabel: dbsLabel(row.dbs_issue_date, row.dbs_update_service, today),
      qualificationSummary: qualificationSummary(personQuals),
      supervisionDue: nextSupervision ? dateOnly(nextSupervision) : null,
      supervisionLabel: supervisionLabel(nextSupervision, today),
    };
  });

  const inPostPeople = people.filter((person) => person.status === "in_post");
  const figures = {
    inPost: inPostPeople.length,
    leavers: people.filter((person) => person.status === "leaver").length,
    dbsInDate: inPostPeople.filter((person) => person.dbsLabel !== "Due").length,
    level3OrAbove: inPostPeople.filter((person) =>
      quals.some(
        (item) =>
          item.staff_id === person.id &&
          (item.type === "L3" || item.type === "L5") &&
          item.status === "achieved",
      ),
    ).length,
    supervisionInDate: inPostPeople.filter((person) => {
      if (!person.supervisionDue) return false;
      return person.supervisionDue >= today;
    }).length,
  };

  const expiring: StaffExpiringItem[] = [];
  for (const person of inPostPeople) {
    for (const qual of quals.filter((item) => item.staff_id === person.id && item.due_by)) {
      const due = dateOnly(qual.due_by!);
      if (due >= today && due <= in30) {
        expiring.push({
          kind: "qualification",
          staffId: person.id,
          staffName: person.name,
          label: `${qual.type} · ${qual.status.replaceAll("_", " ")}`,
          dueOn: due,
          daysLeft: daysBetween(today, due),
        });
      }
    }
    if (person.supervisionDue && person.supervisionDue >= today && person.supervisionDue <= in30) {
      expiring.push({
        kind: "supervision",
        staffId: person.id,
        staffName: person.name,
        label: "Supervision due",
        dueOn: person.supervisionDue,
        daysLeft: daysBetween(today, person.supervisionDue),
      });
    }
  }
  expiring.sort((left, right) => left.dueOn.localeCompare(right.dueOn) || left.staffName.localeCompare(right.staffName));

  return { people, figures, expiring: expiring.slice(0, 12) };
}

export async function getStaffMember(
  db: RequestDb,
  context: RequestContext,
  staffId: string,
): Promise<StaffProfile> {
  assertManager(context);
  if (!uuidPattern.test(staffId)) throw new AccessDeniedError();

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      user_id: string;
      name: string;
      email: string;
      role: string;
      home_ids: string[];
      start_date: Date;
      leave_date: Date | null;
      dbs_issue_date: Date | null;
      dbs_update_service: boolean;
    }>
  >`
    SELECT
      sm.id::text,
      sm.user_id::text,
      u.name,
      u.email,
      sm.role,
      sm.home_ids::text[],
      sm.start_date,
      sm.leave_date,
      sm.dbs_issue_date,
      sm.dbs_update_service
    FROM staff_member AS sm
    JOIN app_user AS u ON u.id = sm.user_id
    WHERE sm.id = ${staffId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();

  const quals = await db.$queryRaw<
    Array<{
      id: string;
      type: string;
      status: string;
      due_by: Date | null;
      achieved_at: Date | null;
      evidence_file: string | null;
    }>
  >`
    SELECT id::text, type, status, due_by, achieved_at, evidence_file
    FROM qualification
    WHERE staff_id = ${row.id}::uuid
    ORDER BY due_by NULLS LAST, type
  `;

  const supervisions = await db.$queryRaw<
    Array<{
      id: string;
      supervisor_name: string;
      held_at: Date | null;
      next_due: Date;
    }>
  >`
    SELECT
      s.id::text,
      u.name AS supervisor_name,
      s.held_at,
      s.next_due
    FROM supervision AS s
    JOIN staff_member AS supervisor ON supervisor.id = s.supervisor_id
    JOIN app_user AS u ON u.id = supervisor.user_id
    WHERE s.staff_id = ${row.id}::uuid
    ORDER BY s.next_due ASC, s.id
    LIMIT 12
  `;

  const homes = await homeNameMap(db, row.home_ids);
  const today = startOfLocalDay();

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    email: row.email,
    role: row.role,
    roleLabel: labelRole(row.role),
    homeIds: row.home_ids,
    homeNames: row.home_ids.map((id) => homes.get(id) ?? "Home"),
    startDate: dateOnly(row.start_date),
    leaveDate: row.leave_date ? dateOnly(row.leave_date) : null,
    status: row.leave_date ? "leaver" : "in_post",
    dbsIssueDate: row.dbs_issue_date ? dateOnly(row.dbs_issue_date) : null,
    dbsUpdateService: row.dbs_update_service,
    dbsLabel: dbsLabel(row.dbs_issue_date, row.dbs_update_service, today),
    qualifications: quals.map((item) => ({
      id: item.id,
      type: item.type,
      status: item.status,
      dueBy: item.due_by ? dateOnly(item.due_by) : null,
      achievedAt: item.achieved_at ? dateOnly(item.achieved_at) : null,
      evidenceFile: item.evidence_file,
    })),
    supervisions: supervisions.map((item) => ({
      id: item.id,
      supervisorName: item.supervisor_name,
      heldAt: item.held_at ? item.held_at.toISOString() : null,
      nextDue: dateOnly(item.next_due),
    })),
  };
}

function assertManager(context: RequestContext) {
  if (!managerRoles.has(context.role)) throw new AccessDeniedError();
}

async function homeNameMap(db: RequestDb, homeIds: readonly string[]): Promise<Map<string, string>> {
  const unique = [...new Set(homeIds.filter((id) => uuidPattern.test(id)))];
  if (unique.length === 0) return new Map();
  const rows = await db.$queryRaw<Array<{ id: string; name: string }>>`
    SELECT id::text, name FROM home WHERE id = ANY (${unique}::uuid[])
  `;
  return new Map(rows.map((row) => [row.id, row.name]));
}

function labelRole(role: string): string {
  if (role in roleLabels) return roleLabels[role as MvpRole];
  return role.replaceAll("_", " ");
}

function dbsLabel(issue: Date | null, updateService: boolean, today: string): string {
  if (updateService) return "Update service";
  if (!issue) return "Due";
  const issued = dateOnly(issue);
  const renewBy = addYears(issued, 3);
  return renewBy >= today ? "Checked" : "Due";
}

function qualificationSummary(
  quals: readonly { type: string; status: string }[],
): string {
  const achieved = quals.find((item) => item.status === "achieved");
  if (achieved) return achieved.type;
  const enrolled = quals.find((item) => item.status === "in_progress" || item.status === "required");
  if (enrolled) return "Enrolled";
  return "—";
}

function supervisionLabel(nextDue: Date | null, today: string): string {
  if (!nextDue) return "Not booked";
  const due = dateOnly(nextDue);
  if (due < today) {
    const overdue = daysBetween(due, today);
    return `Overdue ${overdue}d`;
  }
  return "In date";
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

function addYears(isoDate: string, years: number): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  date.setUTCFullYear(date.getUTCFullYear() + years);
  return date.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  const start = new Date(`${from}T12:00:00.000Z`).getTime();
  const end = new Date(`${to}T12:00:00.000Z`).getTime();
  return Math.round((end - start) / 86_400_000);
}
