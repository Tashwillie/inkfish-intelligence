// T-053. FR-LMS-4. Assign by role, home or person; due dates; refresher defaults; reminders.
// DECISION-15: email reminders are queued only until SES (T-094).

import { randomUUID } from "node:crypto";
import { createTask, hasOpenTaskForOwner, TaskValidationError } from "../workforce/public";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import type { AssignmentAssigneeType } from "./public";

export type AssignmentRow = {
  id: string;
  courseId: string;
  courseTitle: string;
  assigneeType: AssignmentAssigneeType;
  assigneeUserId: string | null;
  assigneeUserName: string | null;
  assigneeRole: string | null;
  assigneeHomeId: string | null;
  assigneeHomeName: string | null;
  dueAt: string | null;
  reason: string | null;
  assignedBy: string | null;
  createdAt: string;
  lastRemindedAt: string | null;
};

export type AssignmentBoard = {
  assignments: readonly AssignmentRow[];
  figures: {
    total: number;
    withDue: number;
    overdue: number;
    role: number;
    home: number;
    person: number;
  };
};

export type CreateAssignmentInput = {
  courseId: string;
  assigneeType: string;
  assigneeUserId?: string | null;
  assigneeRole?: string | null;
  assigneeHomeId?: string | null;
  dueAt?: string | null;
  reason?: string | null;
};

export type ReminderDispatchResult = {
  inApp: number;
  emailQueued: number;
  checked: number;
};

export class AssignmentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssignmentValidationError";
  }
}

const managerRoles = new Set(["registered_manager", "responsible_individual", "tenant_admin"]);
const assignableRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
  "tenant_admin",
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dueSoonDays = 7;
const remindCooldownHours = 72;

export async function listAssignments(
  db: RequestDb,
  context: RequestContext,
): Promise<AssignmentBoard> {
  assertManager(context);
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      course_id: string;
      course_title: string;
      assignee_type: string;
      assignee_user_id: string | null;
      assignee_user_name: string | null;
      assignee_role: string | null;
      assignee_home_id: string | null;
      assignee_home_name: string | null;
      due_at: Date | null;
      reason: string | null;
      assigned_by: string | null;
      created_at: Date;
      last_reminded_at: Date | null;
    }>
  >`
    SELECT
      a.id::text,
      a.course_id::text,
      c.title AS course_title,
      a.assignee_type,
      a.assignee_user_id::text,
      u.name AS assignee_user_name,
      a.assignee_role,
      a.assignee_home_id::text,
      h.name AS assignee_home_name,
      a.due_at,
      a.reason,
      a.assigned_by::text,
      a.created_at,
      a.last_reminded_at
    FROM course_assignment AS a
    JOIN course AS c ON c.id = a.course_id
    LEFT JOIN app_user AS u ON u.id = a.assignee_user_id
    LEFT JOIN home AS h ON h.id = a.assignee_home_id
    ORDER BY a.due_at NULLS LAST, a.created_at DESC, a.id
  `;

  const now = Date.now();
  const assignments = rows.map(toAssignmentRow);
  return {
    assignments,
    figures: {
      total: assignments.length,
      withDue: assignments.filter((row) => row.dueAt).length,
      overdue: assignments.filter(
        (row) => row.dueAt && new Date(row.dueAt).getTime() < now,
      ).length,
      role: assignments.filter((row) => row.assigneeType === "role").length,
      home: assignments.filter((row) => row.assigneeType === "home").length,
      person: assignments.filter((row) => row.assigneeType === "user").length,
    },
  };
}

export async function createAssignment(
  db: RequestDb,
  context: RequestContext,
  input: CreateAssignmentInput,
): Promise<AssignmentRow> {
  assertManager(context);
  if (!uuidPattern.test(input.courseId)) throw new AssignmentValidationError("Choose a course.");

  const assigneeType = parseAssigneeType(input.assigneeType);
  const assigneeUserId =
    assigneeType === "user" ? requireUuid(input.assigneeUserId, "Choose a person.") : null;
  const assigneeRole =
    assigneeType === "role" ? requireRole(input.assigneeRole) : null;
  const assigneeHomeId =
    assigneeType === "home" ? requireUuid(input.assigneeHomeId, "Choose a home.") : null;
  const reason = input.reason?.trim() ? input.reason.trim().slice(0, 2000) : null;

  const courseRows = await db.$queryRaw<
    Array<{ id: string; title: string; refresher_months: number | null; status: string }>
  >`
    SELECT id::text, title, refresher_months, status
    FROM course
    WHERE id = ${input.courseId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const course = courseRows[0];
  if (!course || course.status !== "active") {
    throw new AssignmentValidationError("That course is not available to assign.");
  }

  let dueAt = parseDueAt(input.dueAt);
  if (!dueAt && course.refresher_months) {
    dueAt = addMonthsIso(new Date(), course.refresher_months);
  }

  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO course_assignment (
      id, tenant_id, course_id, assignee_type, assignee_user_id, assignee_role, assignee_home_id,
      due_at, assigned_by, reason, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${input.courseId.toLowerCase()}::uuid,
      ${assigneeType},
      ${assigneeUserId}::uuid,
      ${assigneeRole},
      ${assigneeHomeId}::uuid,
      ${dueAt}::timestamptz,
      ${context.userId}::uuid,
      ${reason},
      ${context.userId}::uuid
    )
  `;

  const recipients = await resolveRecipients(db, {
    assigneeType,
    assigneeUserId,
    assigneeRole,
    assigneeHomeId,
  });
  for (const person of recipients) {
    await notifyAssignee(db, context, {
      assignmentId: id,
      courseTitle: course.title,
      userId: person.userId,
      homeId: person.homeId,
      dueAt,
      kind: "assigned",
    });
  }
  if (recipients.length > 0) {
    await db.$executeRaw`
      UPDATE course_assignment
      SET last_reminded_at = now(), updated_at = now()
      WHERE id = ${id}::uuid
    `;
  }

  const board = await listAssignments(db, context);
  const created = board.assignments.find((row) => row.id === id);
  if (!created) throw new AccessDeniedError();
  return created;
}

export async function dispatchLearningReminders(
  db: RequestDb,
  context: RequestContext,
): Promise<ReminderDispatchResult> {
  assertManager(context);
  const horizon = new Date(Date.now() + dueSoonDays * 24 * 60 * 60 * 1000).toISOString();
  const cooldown = new Date(Date.now() - remindCooldownHours * 60 * 60 * 1000).toISOString();

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      course_title: string;
      assignee_type: string;
      assignee_user_id: string | null;
      assignee_role: string | null;
      assignee_home_id: string | null;
      due_at: Date;
      last_reminded_at: Date | null;
    }>
  >`
    SELECT
      a.id::text,
      c.title AS course_title,
      a.assignee_type,
      a.assignee_user_id::text,
      a.assignee_role,
      a.assignee_home_id::text,
      a.due_at,
      a.last_reminded_at
    FROM course_assignment AS a
    JOIN course AS c ON c.id = a.course_id
    WHERE a.due_at IS NOT NULL
      AND a.due_at <= ${horizon}::timestamptz
      AND (a.last_reminded_at IS NULL OR a.last_reminded_at < ${cooldown}::timestamptz)
      AND c.status = 'active'
    ORDER BY a.due_at, a.id
  `;

  let inApp = 0;
  let emailQueued = 0;
  const now = Date.now();

  for (const row of rows) {
    const kind = row.due_at.getTime() < now ? "overdue" : "due_soon";
    const recipients = await resolveRecipients(db, {
      assigneeType: row.assignee_type as AssignmentAssigneeType,
      assigneeUserId: row.assignee_user_id,
      assigneeRole: row.assignee_role,
      assigneeHomeId: row.assignee_home_id,
    });
    let touched = false;
    for (const person of recipients) {
      if (await hasCompletedCourse(db, person.userId, row.id)) continue;
      const result = await notifyAssignee(db, context, {
        assignmentId: row.id,
        courseTitle: row.course_title,
        userId: person.userId,
        homeId: person.homeId,
        dueAt: row.due_at.toISOString(),
        kind,
        skipDuplicateTask: true,
      });
      inApp += result.inApp;
      emailQueued += result.emailQueued;
      if (result.inApp || result.emailQueued) touched = true;
    }
    if (touched) {
      await db.$executeRaw`
        UPDATE course_assignment
        SET last_reminded_at = now(), updated_at = now()
        WHERE id = ${row.id}::uuid
      `;
    }
  }

  return { inApp, emailQueued, checked: rows.length };
}

export async function findMatchingAssignmentId(
  db: RequestDb,
  context: RequestContext,
  courseId: string,
): Promise<string | null> {
  const rows = await db.$queryRaw<Array<{ id: string }>>`
    SELECT a.id::text
    FROM course_assignment AS a
    WHERE a.course_id = ${courseId.toLowerCase()}::uuid
      AND (
        (a.assignee_type = 'user' AND a.assignee_user_id = ${context.userId}::uuid)
        OR (a.assignee_type = 'role' AND a.assignee_role = ${context.role})
        OR (
          a.assignee_type = 'home'
          AND a.assignee_home_id = ANY(${context.homeIds}::uuid[])
        )
      )
    ORDER BY
      CASE a.assignee_type WHEN 'user' THEN 0 WHEN 'home' THEN 1 ELSE 2 END,
      a.due_at NULLS LAST,
      a.created_at DESC
    LIMIT 1
  `;
  return rows[0]?.id ?? null;
}

async function notifyAssignee(
  db: RequestDb,
  context: RequestContext,
  input: {
    assignmentId: string;
    courseTitle: string;
    userId: string;
    homeId: string;
    dueAt: string | null;
    kind: "assigned" | "due_soon" | "overdue";
    skipDuplicateTask?: boolean;
  },
): Promise<{ inApp: number; emailQueued: number }> {
  let inApp = 0;
  let emailQueued = 0;
  const title =
    input.kind === "assigned"
      ? `Complete: ${input.courseTitle}`
      : input.kind === "overdue"
        ? `Overdue course: ${input.courseTitle}`
        : `Course due soon: ${input.courseTitle}`;

  const alreadyOpen =
    input.skipDuplicateTask &&
    (await hasOpenTaskForOwner(db, context, {
      ownerUserId: input.userId,
      source: "learning_assignment",
      title,
    }));
  if (!alreadyOpen) {
    inApp += await createLearningTask(db, context, {
      homeId: input.homeId,
      ownerUserId: input.userId,
      title,
      dueAt: input.dueAt,
    });
  }

  if (inApp > 0) {
    await insertReminder(db, context, {
      assignmentId: input.assignmentId,
      userId: input.userId,
      channel: "in_app",
      kind: input.kind,
    });
  }

  // DECISION-15: queue email only; SES send arrives with T-094.
  await insertReminder(db, context, {
    assignmentId: input.assignmentId,
    userId: input.userId,
    channel: "email",
    kind: input.kind,
  });
  emailQueued += 1;

  return { inApp, emailQueued };
}

async function createLearningTask(
  db: RequestDb,
  context: RequestContext,
  input: { homeId: string; ownerUserId: string; title: string; dueAt: string | null },
): Promise<number> {
  try {
    await createTask(db, context, {
      title: input.title,
      homeId: input.homeId,
      ownerUserId: input.ownerUserId,
      source: "learning_assignment",
      priority: "medium",
      ...(input.dueAt ? { dueAt: input.dueAt } : {}),
      notes: "Training assignment reminder",
    });
    return 1;
  } catch (error) {
    if (error instanceof TaskValidationError || error instanceof AccessDeniedError) return 0;
    throw error;
  }
}

async function insertReminder(
  db: RequestDb,
  context: RequestContext,
  input: {
    assignmentId: string;
    userId: string;
    channel: "in_app" | "email";
    kind: "assigned" | "due_soon" | "overdue";
  },
) {
  await db.$executeRaw`
    INSERT INTO learning_reminder (
      id, tenant_id, assignment_id, user_id, channel, kind
    ) VALUES (
      ${randomUUID()}::uuid,
      ${context.tenantId}::uuid,
      ${input.assignmentId}::uuid,
      ${input.userId}::uuid,
      ${input.channel},
      ${input.kind}
    )
  `;
}

async function resolveRecipients(
  db: RequestDb,
  input: {
    assigneeType: AssignmentAssigneeType;
    assigneeUserId: string | null;
    assigneeRole: string | null;
    assigneeHomeId: string | null;
  },
): Promise<Array<{ userId: string; homeId: string }>> {
  if (input.assigneeType === "user" && input.assigneeUserId) {
    const rows = await db.$queryRaw<Array<{ user_id: string; home_id: string }>>`
      SELECT sm.user_id::text, sm.home_ids[1]::text AS home_id
      FROM staff_member AS sm
      WHERE sm.user_id = ${input.assigneeUserId}::uuid
        AND sm.leave_date IS NULL
      LIMIT 1
    `;
    if (rows[0]) return [{ userId: rows[0].user_id, homeId: rows[0].home_id }];
    const fallback = await db.$queryRaw<Array<{ home_id: string }>>`
      SELECT scope_id::text AS home_id
      FROM role_assignment
      WHERE user_id = ${input.assigneeUserId}::uuid
        AND scope_type = 'home'
        AND (valid_to IS NULL OR valid_to > now())
      ORDER BY valid_from DESC
      LIMIT 1
    `;
    if (fallback[0]) return [{ userId: input.assigneeUserId, homeId: fallback[0].home_id }];
    return [];
  }

  if (input.assigneeType === "role" && input.assigneeRole) {
    const rows = await db.$queryRaw<Array<{ user_id: string; home_id: string }>>`
      SELECT sm.user_id::text, sm.home_ids[1]::text AS home_id
      FROM staff_member AS sm
      WHERE sm.role = ${input.assigneeRole}
        AND sm.leave_date IS NULL
      ORDER BY sm.user_id
    `;
    return rows.map((row) => ({ userId: row.user_id, homeId: row.home_id }));
  }

  if (input.assigneeType === "home" && input.assigneeHomeId) {
    const rows = await db.$queryRaw<Array<{ user_id: string; home_id: string }>>`
      SELECT sm.user_id::text, ${input.assigneeHomeId}::text AS home_id
      FROM staff_member AS sm
      WHERE ${input.assigneeHomeId}::uuid = ANY (sm.home_ids)
        AND sm.leave_date IS NULL
      ORDER BY sm.user_id
    `;
    return rows.map((row) => ({ userId: row.user_id, homeId: row.home_id }));
  }

  return [];
}

async function hasCompletedCourse(
  db: RequestDb,
  userId: string,
  assignmentId: string,
): Promise<boolean> {
  const rows = await db.$queryRaw<Array<{ id: string }>>`
    SELECT a.id::text
    FROM course_attempt AS a
    JOIN course_assignment AS ca ON ca.id = a.assignment_id
    JOIN course_assignment AS target ON target.id = ${assignmentId}::uuid
    WHERE a.user_id = ${userId}::uuid
      AND ca.course_id = target.course_id
      AND a.completion_status = 'completed'
    LIMIT 1
  `;
  return Boolean(rows[0]);
}

function toAssignmentRow(row: {
  id: string;
  course_id: string;
  course_title: string;
  assignee_type: string;
  assignee_user_id: string | null;
  assignee_user_name: string | null;
  assignee_role: string | null;
  assignee_home_id: string | null;
  assignee_home_name: string | null;
  due_at: Date | null;
  reason: string | null;
  assigned_by: string | null;
  created_at: Date;
  last_reminded_at: Date | null;
}): AssignmentRow {
  return {
    id: row.id,
    courseId: row.course_id,
    courseTitle: row.course_title,
    assigneeType: row.assignee_type as AssignmentAssigneeType,
    assigneeUserId: row.assignee_user_id,
    assigneeUserName: row.assignee_user_name,
    assigneeRole: row.assignee_role,
    assigneeHomeId: row.assignee_home_id,
    assigneeHomeName: row.assignee_home_name,
    dueAt: row.due_at ? row.due_at.toISOString() : null,
    reason: row.reason,
    assignedBy: row.assigned_by,
    createdAt: row.created_at.toISOString(),
    lastRemindedAt: row.last_reminded_at ? row.last_reminded_at.toISOString() : null,
  };
}

function parseAssigneeType(value: string): AssignmentAssigneeType {
  if (value === "user" || value === "role" || value === "home") return value;
  throw new AssignmentValidationError("Choose person, role or home.");
}

function requireUuid(value: string | null | undefined, message: string): string {
  if (!value || !uuidPattern.test(value)) throw new AssignmentValidationError(message);
  return value.toLowerCase();
}

function requireRole(value: string | null | undefined): string {
  if (!value || !assignableRoles.has(value)) {
    throw new AssignmentValidationError("Choose a role to assign.");
  }
  return value;
}

function parseDueAt(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const stamp = Date.parse(value);
  if (!Number.isFinite(stamp)) throw new AssignmentValidationError("Enter a valid due date.");
  return new Date(stamp).toISOString();
}

function addMonthsIso(from: Date, months: number): string {
  const next = new Date(from.getTime());
  next.setUTCMonth(next.getUTCMonth() + months);
  return next.toISOString();
}

function assertManager(context: RequestContext) {
  if (!managerRoles.has(context.role)) throw new AccessDeniedError();
}
