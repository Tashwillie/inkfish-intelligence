// T-032. DECISION-22. Minimal staff tasks for U3 ahead of T-040.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys } from "../child/public";

export type TaskPriority = "high" | "medium" | "low";
export type TaskStatus = "open" | "in_progress" | "done" | "cancelled";

export type StaffTaskRow = {
  id: string;
  homeId: string;
  homeName: string;
  ownerUserId: string;
  childId: string | null;
  preferredName: string | null;
  title: string;
  source: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueAt: string | null;
  notes: string | null;
  completedAt: string | null;
};

export type AlertRow = {
  id: string;
  title: string;
  detail: string;
  tone: "high" | "amber" | "info" | "green";
  at: string;
  href: string | null;
};

export type TasksList = {
  tasks: readonly StaffTaskRow[];
  alerts: readonly AlertRow[];
  figures: {
    open: number;
    overdue: number;
    high: number;
    alerts: number;
  };
};

export type SaveTaskInput = {
  title: string;
  homeId: string;
  ownerUserId?: string;
  childId?: string;
  source?: string;
  priority?: TaskPriority;
  dueAt?: string;
  notes?: string;
};

const staffRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listTasksAndAlerts(
  db: RequestDb,
  context: RequestContext,
  filter: { tab?: string } = {},
): Promise<TasksList> {
  assertStaff(context);
  const tab = filter.tab ?? "mine";
  const keys = await ensureTenantFieldKeys(db, context.tenantId);

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      home_id: string;
      home_name: string;
      owner_user_id: string;
      child_id: string | null;
      preferred_name_enc: Buffer | null;
      title: string;
      source: string;
      priority: string;
      status: string;
      due_at: Date | null;
      notes: string | null;
      completed_at: Date | null;
    }>
  >`
    SELECT
      t.id::text,
      t.home_id::text,
      h.name AS home_name,
      t.owner_user_id::text,
      t.child_id::text,
      c.preferred_name_enc,
      t.title,
      t.source,
      t.priority,
      t.status,
      t.due_at,
      t.notes,
      t.completed_at
    FROM staff_task AS t
    JOIN home AS h ON h.id = t.home_id
    LEFT JOIN child AS c ON c.id = t.child_id
    WHERE (
      ${tab}::text = 'team'
      OR (${tab}::text = 'mine' AND t.owner_user_id = ${context.userId}::uuid AND t.status IN ('open', 'in_progress'))
      OR (${tab}::text = 'completed' AND t.status = 'done')
      OR (${tab}::text = 'alerts')
    )
    ORDER BY
      CASE t.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
      t.due_at NULLS LAST,
      t.created_at DESC
  `;

  const tasks =
    tab === "alerts"
      ? []
      : rows.map((row) => ({
          id: row.id,
          homeId: row.home_id,
          homeName: row.home_name,
          ownerUserId: row.owner_user_id,
          childId: row.child_id,
          preferredName: row.preferred_name_enc
            ? decryptUtf8(Buffer.from(row.preferred_name_enc), keys.dataKey)
            : null,
          title: row.title,
          source: row.source,
          priority: parsePriority(row.priority),
          status: parseStatus(row.status),
          dueAt: row.due_at ? row.due_at.toISOString() : null,
          notes: row.notes,
          completedAt: row.completed_at ? row.completed_at.toISOString() : null,
        }));

  const alerts = await listAlerts(db, context);
  const open = tasks.filter((task) => task.status === "open" || task.status === "in_progress");
  const now = Date.now();

  return {
    tasks,
    alerts,
    figures: {
      open: open.length,
      overdue: open.filter((task) => task.dueAt && Date.parse(task.dueAt) < now).length,
      high: open.filter((task) => task.priority === "high").length,
      alerts: alerts.length,
    },
  };
}

export async function createTask(
  db: RequestDb,
  context: RequestContext,
  input: SaveTaskInput,
): Promise<StaffTaskRow> {
  assertStaff(context);
  const title = input.title.trim();
  if (!title) throw new TaskValidationError("Enter a task title.");
  if (!uuidPattern.test(input.homeId)) throw new AccessDeniedError();
  if (!context.homeIds.includes(input.homeId.toLowerCase()) && context.role !== "responsible_individual") {
    throw new AccessDeniedError();
  }
  const ownerUserId =
    input.ownerUserId && uuidPattern.test(input.ownerUserId) ? input.ownerUserId.toLowerCase() : context.userId;
  const childId = input.childId && uuidPattern.test(input.childId) ? input.childId.toLowerCase() : null;
  const dueAt = input.dueAt ? parseDue(input.dueAt) : null;
  const id = randomUUID();

  if (childId) {
    await db.$executeRaw`
      INSERT INTO staff_task (
        id, tenant_id, home_id, owner_user_id, child_id, title, source, priority, status, due_at, notes, created_by
      ) VALUES (
        ${id}::uuid,
        ${context.tenantId}::uuid,
        ${input.homeId.toLowerCase()}::uuid,
        ${ownerUserId}::uuid,
        ${childId}::uuid,
        ${title.slice(0, 500)},
        ${(input.source ?? "manual").trim().slice(0, 100) || "manual"},
        ${input.priority ?? "medium"},
        'open',
        ${dueAt}::timestamptz,
        ${input.notes?.trim() ? input.notes.trim().slice(0, 2000) : null},
        ${context.userId}::uuid
      )
    `;
  } else {
    await db.$executeRaw`
      INSERT INTO staff_task (
        id, tenant_id, home_id, owner_user_id, title, source, priority, status, due_at, notes, created_by
      ) VALUES (
        ${id}::uuid,
        ${context.tenantId}::uuid,
        ${input.homeId.toLowerCase()}::uuid,
        ${ownerUserId}::uuid,
        ${title.slice(0, 500)},
        ${(input.source ?? "manual").trim().slice(0, 100) || "manual"},
        ${input.priority ?? "medium"},
        'open',
        ${dueAt}::timestamptz,
        ${input.notes?.trim() ? input.notes.trim().slice(0, 2000) : null},
        ${context.userId}::uuid
      )
    `;
  }

  const list = await listTasksAndAlerts(db, context, { tab: "team" });
  const created = list.tasks.find((task) => task.id === id);
  if (!created) throw new AccessDeniedError();
  return created;
}

export async function hasOpenTaskForOwner(
  db: RequestDb,
  context: RequestContext,
  input: { ownerUserId: string; source: string; title: string },
): Promise<boolean> {
  assertStaff(context);
  if (!uuidPattern.test(input.ownerUserId)) return false;
  const rows = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text
    FROM staff_task
    WHERE owner_user_id = ${input.ownerUserId.toLowerCase()}::uuid
      AND source = ${input.source.slice(0, 100)}
      AND title = ${input.title.slice(0, 500)}
      AND status IN ('open', 'in_progress')
    LIMIT 1
  `;
  return Boolean(rows[0]);
}

export async function completeTask(
  db: RequestDb,
  context: RequestContext,
  taskId: string,
): Promise<StaffTaskRow> {
  assertStaff(context);
  if (!uuidPattern.test(taskId)) throw new AccessDeniedError();
  const at = new Date().toISOString();
  await db.$executeRaw`
    UPDATE staff_task
    SET status = 'done',
        completed_at = ${at}::timestamptz,
        updated_at = now()
    WHERE id = ${taskId.toLowerCase()}::uuid
      AND status IN ('open', 'in_progress')
  `;
  const list = await listTasksAndAlerts(db, context, { tab: "completed" });
  const done = list.tasks.find((task) => task.id === taskId.toLowerCase());
  if (!done) throw new AccessDeniedError();
  return done;
}

async function listAlerts(db: RequestDb, context: RequestContext): Promise<AlertRow[]> {
  const alerts: AlertRow[] = [];

  const flags = await db.$queryRaw<
    Array<{ id: string; notes: string | null; sent_at: Date; record_id: string }>
  >`
    SELECT n.id::text, n.notes, n.sent_at, n.record_id::text
    FROM notification AS n
    WHERE n.recipient = 'named_person'
      AND n.notified_user_id = ${context.userId}::uuid
      AND n.acknowledged_at IS NULL
    ORDER BY n.sent_at DESC
    LIMIT 20
  `;
  for (const flag of flags) {
    alerts.push({
      id: flag.id,
      title: "Safeguarding flag waiting",
      detail: flag.notes?.trim() || "Named-person flag to acknowledge",
      tone: "high",
      at: flag.sent_at.toISOString(),
      href: `/safeguarding/${flag.record_id}`,
    });
  }

  const unsigned = await db.$queryRaw<Array<{ id: string; type: string; occurred_at: Date }>>`
    SELECT id::text, type, occurred_at
    FROM care_record
    WHERE status = 'submitted'
      AND type IN ('daily_log', 'incident', 'physical_intervention', 'handover')
    ORDER BY occurred_at DESC
    LIMIT 10
  `;
  if (
    context.role === "shift_lead" ||
    context.role === "registered_manager" ||
    context.role === "responsible_individual"
  ) {
    for (const row of unsigned) {
      alerts.push({
        id: `unsigned-${row.id}`,
        title: `Sign off ${labelType(row.type)}`,
        detail: "Submitted and waiting for sign-off",
        tone: "amber",
        at: row.occurred_at.toISOString(),
        href: hrefFor(row.type, row.id),
      });
    }
  }

  return alerts.slice(0, 20);
}

function hrefFor(type: string, id: string): string {
  if (type === "handover") return `/handover/${id}`;
  if (type === "incident" || type === "physical_intervention") return `/incidents/${id}`;
  if (type === "daily_log") return `/logs`;
  return "/tasks";
}

function labelType(type: string): string {
  return type.replaceAll("_", " ");
}

function assertStaff(context: RequestContext) {
  if (!staffRoles.has(context.role)) throw new AccessDeniedError();
}

function parsePriority(value: string): TaskPriority {
  if (value === "high" || value === "low") return value;
  return "medium";
}

function parseStatus(value: string): TaskStatus {
  if (value === "in_progress" || value === "done" || value === "cancelled") return value;
  return "open";
}

function parseDue(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new TaskValidationError("Enter a valid due date.");
  return new Date(parsed).toISOString();
}

export class TaskValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TaskValidationError";
  }
}
