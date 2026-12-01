// T-032. FR-REC-7 / J1. My shift board from live records — no invented training metrics.

import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys, listYoungPeople } from "../child/public";

export type ShiftTimelineItem = {
  id: string;
  at: string;
  title: string;
  detail: string;
  status: "done" | "next" | "due" | "planned";
  href: string | null;
};

export type ShiftYoungPerson = {
  id: string;
  preferredName: string;
  homeName: string;
  whereLabel: string;
  alerts: string | null;
  quickHref: string;
  quickLabel: string;
};

export type ShiftBoard = {
  greeting: string;
  homeName: string;
  roleLabel: string;
  figures: {
    openTasks: number;
    logsWritten: number;
    logsExpected: number;
    medsDue: number;
    awaitingSignOff: number;
  };
  timeline: readonly ShiftTimelineItem[];
  youngPeople: readonly ShiftYoungPerson[];
  focus: readonly { title: string; detail: string; href: string }[];
};

const shiftRoles = new Set(["residential_support_worker", "shift_lead"]);

export async function getShiftBoard(db: RequestDb, context: RequestContext): Promise<ShiftBoard> {
  if (!shiftRoles.has(context.role)) throw new AccessDeniedError();
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const people = await listYoungPeople(db, context, { status: "current" });
  const homeName = people.people[0]?.homeName ?? "Your home";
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
    WHERE r.occurred_at >= ${start}::timestamptz
      AND r.occurred_at <= ${end}::timestamptz
    ORDER BY r.occurred_at ASC, r.id
  `;

  const openTasks = await db.$queryRaw<Array<{ count: number }>>`
    SELECT count(*)::int AS count
    FROM staff_task
    WHERE owner_user_id = ${context.userId}::uuid
      AND status IN ('open', 'in_progress')
  `;

  const logsWritten = todayRecords.filter(
    (row) => row.type === "daily_log" && (row.status === "submitted" || row.status === "signed"),
  ).length;
  const awaitingSignOff = todayRecords.filter((row) => row.status === "submitted").length;
  const medsDue = todayRecords.filter(
    (row) => row.type === "medication" && row.status === "draft",
  ).length;

  const timeline: ShiftTimelineItem[] = todayRecords.slice(0, 12).map((row) => {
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
      status: row.status === "signed" ? "done" : row.status === "submitted" ? "next" : "due",
      href: hrefFor(row.type, row.id),
    };
  });

  const youngPeople: ShiftYoungPerson[] = people.people.slice(0, 8).map((person) => ({
    id: person.id,
    preferredName: person.preferredName,
    homeName: person.homeName,
    whereLabel: "In the home",
    alerts: null,
    quickHref: `/logs/new?childId=${person.id}`,
    quickLabel: "New log",
  }));

  const focus = [
    { title: "New daily log", detail: "Record what happened this shift", href: "/logs/new" },
    { title: "Report incident", detail: "Incidents and physical interventions", href: "/incidents/new" },
    { title: "Start handover", detail: "Close the shift with checks and sign-off", href: "/handover/new" },
  ];

  return {
    greeting: greetingFor(new Date()),
    homeName,
    roleLabel: context.role === "shift_lead" ? "Shift lead" : "Residential support worker",
    figures: {
      openTasks: openTasks[0]?.count ?? 0,
      logsWritten,
      logsExpected: Math.max(people.people.length, logsWritten),
      medsDue,
      awaitingSignOff,
    },
    timeline,
    youngPeople,
    focus,
  };
}

function greetingFor(date: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" }).format(
      date,
    ),
  );
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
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
  const start = startOfLocalDay();
  return start.replace("T00:00:00.000Z", "T23:59:59.999Z");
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
