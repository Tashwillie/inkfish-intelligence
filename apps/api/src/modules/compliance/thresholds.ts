// T-063. FR-CMP-4 / FR-CMP-5.
// Thresholds are editable by the manager. They are not a verified legal limit.
// Reg 44 and Reg 45 visit rows are recorded in T-066; this list shows dates we already hold.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export const defaultThresholds = [
  {
    code: "missing_episodes",
    label: "Missing episodes before a notification",
    valueInt: 3,
    unit: "count",
  },
  {
    code: "restraint_count",
    label: "Restraints before a notification",
    valueInt: 3,
    unit: "count",
  },
  {
    code: "voice_interval_days",
    label: "Voice of the child at least every",
    valueInt: 7,
    unit: "days",
  },
  { code: "return_interview_hours", label: "Return interview within", valueInt: 72, unit: "hours" },
  {
    code: "supervision_interval_weeks",
    label: "Supervision at least every",
    valueInt: 6,
    unit: "weeks",
  },
  { code: "log_signoff_hours", label: "Log signed within", valueInt: 24, unit: "hours" },
] as const;

export type ThresholdCode = (typeof defaultThresholds)[number]["code"];

export interface ThresholdRow {
  code: ThresholdCode;
  label: string;
  valueInt: number;
  unit: string;
}

export interface OverdueItem {
  kind: "supervision" | "training" | "plan_review" | "action";
  label: string;
  dueOn: string;
  status: "overdue" | "due_soon";
  regulationReference: string;
  sourceId: string;
}

const managerRoles = new Set(["registered_manager", "responsible_individual", "tenant_admin"]);

export class ThresholdValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ThresholdValidationError";
  }
}

export function thresholdStatus(
  count: number | null,
  limit: number,
): "green" | "amber" | "red" | "missing" {
  if (count === null) return "missing";
  if (count > limit) return "red";
  if (count === limit) return "amber";
  return "green";
}

export async function listThresholds(
  db: RequestDb,
  context: RequestContext,
): Promise<ThresholdRow[]> {
  assertManager(context);
  await ensureThresholds(db, context);
  const rows = await db.$queryRaw<
    Array<{ code: string; label: string; value_int: number; unit: string }>
  >`
    SELECT code, label, value_int, unit
    FROM compliance_threshold
    ORDER BY code
  `;
  return rows.map((row) => ({
    code: row.code as ThresholdCode,
    label: row.label,
    valueInt: row.value_int,
    unit: row.unit,
  }));
}

export async function updateThreshold(
  db: RequestDb,
  context: RequestContext,
  input: { code: string; valueInt: number },
): Promise<ThresholdRow> {
  assertManager(context);
  const known = defaultThresholds.find((item) => item.code === input.code);
  if (!known) throw new ThresholdValidationError("Choose a threshold from the list.");
  if (!Number.isInteger(input.valueInt) || input.valueInt < 1 || input.valueInt > 365) {
    throw new ThresholdValidationError("Enter a whole number from 1 to 365.");
  }
  await ensureThresholds(db, context);
  const rows = await db.$queryRaw<
    Array<{ code: string; label: string; value_int: number; unit: string }>
  >`
    UPDATE compliance_threshold
    SET value_int = ${input.valueInt}
    WHERE code = ${input.code}
    RETURNING code, label, value_int, unit
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  return {
    code: row.code as ThresholdCode,
    label: row.label,
    valueInt: row.value_int,
    unit: row.unit,
  };
}

export async function listOverdue(
  db: RequestDb,
  context: RequestContext,
  today: string,
): Promise<OverdueItem[]> {
  assertManager(context);
  const soon = addDays(today, 30);
  const rows = await db.$queryRaw<
    Array<{
      kind: OverdueItem["kind"];
      label: string;
      due_on: Date | string;
      source_id: string;
      regulation: string;
    }>
  >`
    SELECT 'supervision' AS kind, 'Supervision' AS label, s.next_due AS due_on, s.id::text AS source_id, 'CHR-2015-13' AS regulation
    FROM supervision AS s
    WHERE s.next_due <= ${soon}::date
    UNION ALL
    SELECT 'training', 'Training certificate', cert.expires_at::date, cert.id::text, 'CHR-2015-13'
    FROM certificate AS cert
    WHERE cert.expires_at IS NOT NULL AND cert.expires_at::date <= ${soon}::date
    UNION ALL
    SELECT 'plan_review', 'Plan review', p.review_due, p.id::text, 'CHR-2015-14'
    FROM plan AS p
    WHERE p.review_due IS NOT NULL AND p.review_due <= ${soon}::date
    UNION ALL
    SELECT 'action', 'Open action', a.due_at::date, a.id::text, 'CHR-2015-13'
    FROM compliance_action AS a
    WHERE a.status = 'open' AND a.due_at::date <= ${soon}::date
    ORDER BY due_on, kind, source_id
  `;
  return rows.map((row) => {
    const dueOn =
      typeof row.due_on === "string"
        ? row.due_on.slice(0, 10)
        : row.due_on.toISOString().slice(0, 10);
    return {
      kind: row.kind,
      label: row.label,
      dueOn,
      status: dueOn < today ? "overdue" : "due_soon",
      regulationReference: row.regulation,
      sourceId: row.source_id,
    };
  });
}

async function ensureThresholds(db: RequestDb, context: RequestContext): Promise<void> {
  for (const item of defaultThresholds) {
    const id = randomUUID();
    await db.$executeRaw`
      INSERT INTO compliance_threshold (id, tenant_id, code, label, value_int, unit, created_by)
      SELECT ${id}::uuid, ${context.tenantId}::uuid, ${item.code}, ${item.label}, ${item.valueInt}, ${item.unit}, ${context.userId}::uuid
      WHERE NOT EXISTS (SELECT 1 FROM compliance_threshold WHERE code = ${item.code})
    `;
  }
}

function assertManager(context: RequestContext) {
  if (!managerRoles.has(context.role)) throw new AccessDeniedError();
}

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
