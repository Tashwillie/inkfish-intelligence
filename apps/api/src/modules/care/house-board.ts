// T-034. NFR-9 / S4. House dashboard board from live records — no invented readiness scores.

import { AccessDeniedError, assertAccess } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys, listYoungPeople } from "../child/public";

export type HouseBoard = {
  homeId: string;
  homeName: string;
  roleLabel: string;
  figures: {
    onShift: number;
    logsWritten: number;
    logsExpected: number;
    awaitingSignOff: number;
    openTasks: number;
    onShiftStaff: number;
    complianceRed: number;
    complianceAmber: number;
    complianceGreen: number;
    openActions: number;
  };
  timeline: readonly {
    id: string;
    at: string;
    title: string;
    detail: string;
    status: "done" | "next" | "due" | "planned";
    href: string | null;
  }[];
  youngPeople: readonly {
    id: string;
    preferredName: string;
    whereLabel: string;
    alerts: string | null;
    quickHref: string;
    quickLabel: string;
  }[];
};

const houseRoles = new Set(["shift_lead", "registered_manager", "responsible_individual"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getHouseBoard(
  db: RequestDb,
  context: RequestContext,
  homeId: string,
): Promise<HouseBoard> {
  if (!houseRoles.has(context.role)) throw new AccessDeniedError();
  if (!uuidPattern.test(homeId)) throw new AccessDeniedError();
  assertAccess(context, { kind: "home", homeId });

  const homes = await db.$queryRaw<Array<{ id: string; name: string }>>`
    SELECT id::text, name FROM home WHERE id = ${homeId.toLowerCase()}::uuid LIMIT 1
  `;
  const home = homes[0];
  if (!home) throw new AccessDeniedError();

  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const people = await listYoungPeople(db, context, { status: "current", homeId });
  const start = startOfLocalDay();
  const end = endOfLocalDay();

  const todayRecords = await db.$queryRaw<
    Array<{
      id: string;
      type: string;
      status: string;
      occurred_at: Date;
      preferred_name_enc: Buffer;
      body: unknown;
    }>
  >`
    SELECT
      r.id::text,
      r.type,
      r.status,
      r.occurred_at,
      c.preferred_name_enc,
      v.body
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.home_id = ${homeId.toLowerCase()}::uuid
      AND r.occurred_at >= ${start}::timestamptz
      AND r.occurred_at <= ${end}::timestamptz
    ORDER BY r.occurred_at ASC, r.id
  `;

  const openTasks = await db.$queryRaw<Array<{ count: number }>>`
    SELECT count(*)::int AS count
    FROM staff_task
    WHERE home_id = ${homeId.toLowerCase()}::uuid
      AND status IN ('open', 'in_progress')
  `;
  const shifts = await db.$queryRaw<Array<{ count: number }>>`
    SELECT count(DISTINCT staff_id)::int AS count
    FROM staff_shift
    WHERE home_id = ${homeId.toLowerCase()}::uuid
      AND starts_at <= now()
      AND ends_at >= now()
  `;
  const compliance = await db.$queryRaw<Array<{ status: string; count: number }>>`
    SELECT latest.status, count(*)::int AS count
    FROM (
      SELECT DISTINCT ON (rule_code, scope_type, scope_id) status
      FROM rule_result
      WHERE home_id = ${homeId.toLowerCase()}::uuid
      ORDER BY rule_code, scope_type, scope_id, created_at DESC
    ) AS latest
    GROUP BY latest.status
  `;
  const actions = await db.$queryRaw<Array<{ count: number }>>`
    SELECT count(*)::int AS count
    FROM compliance_action
    WHERE home_id = ${homeId.toLowerCase()}::uuid
      AND status = 'open'
  `;
  const complianceCount = (status: string) => compliance.find((row) => row.status === status)?.count ?? 0;

  const logsWritten = todayRecords.filter(
    (row) => row.type === "daily_log" && (row.status === "submitted" || row.status === "signed"),
  ).length;
  const awaitingSignOff = todayRecords.filter((row) => row.status === "submitted").length;

  const timeline = todayRecords.slice(0, 12).map((row) => {
    const name = decryptUtf8(Buffer.from(row.preferred_name_enc), keys.dataKey);
    const body = asBody(row.body);
    const summary =
      (typeof body.what_happened === "string" && body.what_happened) ||
      (typeof body.summary === "string" && body.summary) ||
      (typeof body.child_words === "string" && body.child_words) ||
      labelType(row.type);
    return {
      id: row.id,
      at: row.occurred_at.toISOString(),
      title: `${labelType(row.type)} · ${name}`,
      detail: summary.trim().slice(0, 140),
      status: (row.status === "signed"
        ? "done"
        : row.status === "submitted"
          ? "next"
          : "due") as "done" | "next" | "due",
      href: hrefFor(row.type, row.id),
    };
  });

  const youngPeople = people.people.slice(0, 8).map((person) => ({
    id: person.id,
    preferredName: person.preferredName,
    whereLabel: "In the home",
    alerts: null as string | null,
    quickHref: `/logs/new?childId=${person.id}`,
    quickLabel: "New log",
  }));

  return {
    homeId: home.id,
    homeName: home.name,
    roleLabel: roleLabel(context.role),
    figures: {
      onShift: shifts[0]?.count ?? 0,
      onShiftStaff: shifts[0]?.count ?? 0,
      complianceRed: complianceCount("red"),
      complianceAmber: complianceCount("amber"),
      complianceGreen: complianceCount("green"),
      openActions: actions[0]?.count ?? 0,
      logsWritten,
      logsExpected: Math.max(people.people.length, logsWritten),
      awaitingSignOff,
      openTasks: openTasks[0]?.count ?? 0,
    },
    timeline,
    youngPeople,
  };
}

function roleLabel(role: string): string {
  if (role === "shift_lead") return "Shift lead";
  if (role === "registered_manager") return "Registered manager";
  return "Responsible individual";
}

function startOfLocalDay(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value ?? "2026";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}T00:00:00.000Z`;
}

function endOfLocalDay(): string {
  return startOfLocalDay().replace("T00:00:00.000Z", "T23:59:59.999Z");
}

function hrefFor(type: string, id: string): string | null {
  if (type === "handover") return `/handover/${id}`;
  if (type === "incident" || type === "physical_intervention") return `/incidents/${id}`;
  if (type === "key_work" || type === "family_time" || type === "voice_of_child") return `/key-work/${id}`;
  if (type === "health" || type === "education") return `/health-education/${id}`;
  if (type === "safeguarding_concern" || type === "complaint") return `/safeguarding/${id}`;
  if (type === "medication") return `/medication`;
  if (type === "daily_log") return `/logs`;
  return null;
}

function labelType(type: string): string {
  return type.replaceAll("_", " ");
}

function asBody(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}
