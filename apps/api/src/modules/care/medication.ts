// T-029. FR-REC-1. DECISION-9.
// Digital MAR: administration, PRN and errors with two signatures. No barcode or NFC.

import { randomUUID } from "node:crypto";
import { isMedicationMarEnabled } from "@inkfish/shared";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys, getYoungPersonSummary } from "../child/public";
import { RecordBodyValidationError, validateBody } from "./validate-body";

export type MedicationOutcome = "given" | "refused" | "omitted" | "withheld" | "error" | "prn";

export type MedicationRow = {
  id: string;
  childId: string;
  preferredName: string;
  homeId: string;
  homeName: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  medicationName: string;
  dose: string;
  outcome: MedicationOutcome | null;
  givenBy: string | null;
  secondChecker: string | null;
  isPrn: boolean;
  scheduledAt: string | null;
  summary: string;
};

export type MarCell = {
  date: string;
  status: "given" | "due" | "prn" | "error" | "empty";
  count: number;
  recordId: string | null;
};

export type MarRow = {
  medicationName: string;
  dose: string;
  slotLabel: string;
  isPrn: boolean;
  cells: readonly MarCell[];
};

export type MedicationBoard = {
  figures: {
    dueNow: number;
    givenToday: number;
    prnUsed7Days: number;
    errors90Days: number;
  };
  due: readonly MedicationRow[];
  today: readonly MedicationRow[];
  mar: {
    childId: string;
    preferredName: string;
    weekStart: string;
    rows: readonly MarRow[];
  } | null;
  enabled: true;
};

export type AdministerInput = {
  childId: string;
  occurredAt: string;
  medicationName: string;
  dose: string;
  outcome: MedicationOutcome;
  givenBy: string;
  secondChecker: string;
  scheduledAt?: string;
  isPrn?: boolean;
  reason?: string;
  notes?: string;
};

const careRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertMedicationEnabled() {
  // DECISION-9
  if (!isMedicationMarEnabled()) throw new AccessDeniedError();
}

export async function getMedicationBoard(
  db: RequestDb,
  context: RequestContext,
  options: { childId?: string; weekStart?: string } = {},
): Promise<MedicationBoard> {
  assertMedicationEnabled();
  assertCareAccess(context);
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const childId =
    options.childId && uuidPattern.test(options.childId) ? options.childId.toLowerCase() : null;
  const weekStart = mondayOf(options.weekStart ? parseDate(options.weekStart) : new Date());
  const weekEnd = addDays(weekStart, 7);
  const today = londonDate(new Date());
  const sevenDaysAgo = addDays(new Date(), -7).toISOString();
  const ninetyDaysAgo = addDays(new Date(), -90).toISOString();

  const rows = await loadEvents(db, context, {
    from: ninetyDaysAgo,
    to: weekEnd.toISOString(),
    childId,
  });

  const mapped = rows.map((row) => toRow(row, keys.dataKey));
  const due = mapped.filter((row) => row.status === "draft" || row.status === "submitted");
  const todayRows = mapped.filter(
    (row) => londonDate(new Date(row.occurredAt)) === today || (row.scheduledAt && londonDate(new Date(row.scheduledAt)) === today),
  );
  const givenToday = todayRows.filter((row) => row.status === "signed" && row.outcome === "given").length;
  const prnUsed7Days = mapped.filter(
    (row) => row.isPrn && row.status === "signed" && Date.parse(row.occurredAt) >= Date.parse(sevenDaysAgo),
  ).length;
  const errors90Days = mapped.filter((row) => row.outcome === "error" && row.status === "signed").length;

  const focusChildId = childId ?? todayRows[0]?.childId ?? mapped[0]?.childId ?? null;
  const mar =
    focusChildId === null
      ? null
      : buildMar(
          mapped.filter((row) => row.childId === focusChildId),
          focusChildId,
          mapped.find((row) => row.childId === focusChildId)?.preferredName ?? "Young person",
          weekStart,
        );

  return {
    enabled: true,
    figures: {
      dueNow: due.length,
      givenToday,
      prnUsed7Days,
      errors90Days,
    },
    due,
    today: todayRows,
    mar,
  };
}

export async function administerMedication(
  db: RequestDb,
  context: RequestContext,
  input: AdministerInput,
): Promise<MedicationRow> {
  assertMedicationEnabled();
  assertCareAccess(context);
  const givenBy = input.givenBy.trim();
  const secondChecker = input.secondChecker.trim();
  if (!givenBy || !secondChecker) {
    throw new RecordBodyValidationError("Enter given by and a second checker.");
  }
  if (givenBy.toLowerCase() === secondChecker.toLowerCase()) {
    throw new RecordBodyValidationError("The second checker must be a different person.");
  }
  const outcome = parseOutcome(input.outcome);
  const body: Record<string, unknown> = {
    medication_name: input.medicationName.trim(),
    dose: input.dose.trim(),
    outcome,
    given_by: givenBy,
    second_checker: secondChecker,
  };
  if (input.scheduledAt?.trim()) body.scheduled_at = parseOccurredAt(input.scheduledAt);
  if (input.isPrn === true || outcome === "prn") body.is_prn = true;
  if (input.reason?.trim()) body.reason = input.reason.trim();
  if (input.notes?.trim()) body.notes = input.notes.trim();
  validateBody("medication_event", body);

  const person = await getYoungPersonSummary(db, context, input.childId);
  const occurredAt = parseOccurredAt(input.occurredAt);
  const id = randomUUID();
  const signedAt = new Date().toISOString();
  await db.$executeRaw`
    INSERT INTO care_record (
      id, tenant_id, child_id, home_id, author_id, type, status, occurred_at,
      signed_at, signed_by, current_version, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${person.id}::uuid,
      ${person.homeId}::uuid,
      ${context.userId}::uuid,
      'medication_event',
      'signed',
      ${occurredAt}::timestamptz,
      ${signedAt}::timestamptz,
      ${context.userId}::uuid,
      1,
      ${context.userId}::uuid
    )
  `;
  await db.$executeRaw`
    INSERT INTO record_version (id, tenant_id, record_id, version, body, created_by)
    VALUES (
      ${randomUUID()}::uuid,
      ${context.tenantId}::uuid,
      ${id}::uuid,
      1,
      ${JSON.stringify(body)}::jsonb,
      ${context.userId}::uuid
    )
  `;
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const loaded = await loadEvents(db, context, { recordId: id });
  const row = loaded[0];
  if (!row) throw new AccessDeniedError();
  return toRow(row, keys.dataKey);
}

async function loadEvents(
  db: RequestDb,
  context: RequestContext,
  filter: { from?: string; to?: string; childId?: string | null; recordId?: string },
) {
  const from = filter.from ?? null;
  const to = filter.to ?? null;
  const childId = filter.childId ?? null;
  const recordId = filter.recordId ?? null;
  return db.$queryRaw<
    Array<{
      id: string;
      child_id: string;
      preferred_name_enc: Buffer;
      home_id: string;
      home_name: string;
      status: string;
      occurred_at: Date;
      body: unknown;
    }>
  >`
    SELECT
      r.id::text,
      r.child_id::text,
      c.preferred_name_enc,
      r.home_id::text,
      h.name AS home_name,
      r.status,
      r.occurred_at,
      v.body
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN home AS h ON h.id = r.home_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.type = 'medication_event'
      AND (${recordId}::text IS NULL OR r.id = ${recordId}::uuid)
      AND (${childId}::text IS NULL OR r.child_id = ${childId}::uuid)
      AND (${from}::text IS NULL OR r.occurred_at >= ${from}::timestamptz)
      AND (${to}::text IS NULL OR r.occurred_at < ${to}::timestamptz)
    ORDER BY r.occurred_at DESC, r.id
  `;
}

function buildMar(
  rows: readonly MedicationRow[],
  childId: string,
  preferredName: string,
  weekStart: Date,
): MedicationBoard["mar"] {
  const days = Array.from({ length: 7 }, (_, index) => londonDate(addDays(weekStart, index)));
  const groups = new Map<string, MedicationRow[]>();
  for (const row of rows) {
    const key = `${row.medicationName}|${row.dose}|${row.isPrn ? "PRN" : slotLabel(row)}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  const marRows: MarRow[] = [...groups.entries()].map(([key, group]) => {
    const [medicationName, dose, slot] = key.split("|") as [string, string, string];
    const cells = days.map((date) => {
      const onDay = group.filter((row) => {
        const stamp = row.scheduledAt ?? row.occurredAt;
        return londonDate(new Date(stamp)) === date;
      });
      if (onDay.length === 0) return { date, status: "empty" as const, count: 0, recordId: null };
      const error = onDay.find((row) => row.outcome === "error");
      if (error) return { date, status: "error" as const, count: onDay.length, recordId: error.id };
      const given = onDay.filter((row) => row.outcome === "given" || row.outcome === "prn");
      if (given.length > 0) {
        return {
          date,
          status: onDay.some((row) => row.isPrn) ? ("prn" as const) : ("given" as const),
          count: given.length,
          recordId: given[0]!.id,
        };
      }
      const due = onDay.find((row) => row.status !== "signed");
      if (due) return { date, status: "due" as const, count: onDay.length, recordId: due.id };
      return { date, status: "empty" as const, count: 0, recordId: null };
    });
    return {
      medicationName,
      dose,
      slotLabel: slot,
      isPrn: slot === "PRN",
      cells,
    };
  });
  return {
    childId,
    preferredName,
    weekStart: weekStart.toISOString(),
    rows: marRows,
  };
}

function toRow(
  row: {
    id: string;
    child_id: string;
    preferred_name_enc: Buffer;
    home_id: string;
    home_name: string;
    status: string;
    occurred_at: Date;
    body: unknown;
  },
  dataKey: Buffer,
): MedicationRow {
  const body = asBody(row.body);
  const outcome =
    body.outcome === "given" ||
    body.outcome === "refused" ||
    body.outcome === "omitted" ||
    body.outcome === "withheld" ||
    body.outcome === "error" ||
    body.outcome === "prn"
      ? body.outcome
      : null;
  return {
    id: row.id,
    childId: row.child_id,
    preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), dataKey),
    homeId: row.home_id,
    homeName: row.home_name,
    status: row.status as MedicationRow["status"],
    occurredAt: row.occurred_at.toISOString(),
    medicationName: typeof body.medication_name === "string" ? body.medication_name : "Medicine",
    dose: typeof body.dose === "string" ? body.dose : "",
    outcome,
    givenBy: typeof body.given_by === "string" ? body.given_by : null,
    secondChecker: typeof body.second_checker === "string" ? body.second_checker : null,
    isPrn: body.is_prn === true || outcome === "prn",
    scheduledAt: typeof body.scheduled_at === "string" ? body.scheduled_at : null,
    summary: `${typeof body.medication_name === "string" ? body.medication_name : "Medicine"} · ${outcome ?? row.status}`,
  };
}

function slotLabel(row: MedicationRow): string {
  const stamp = row.scheduledAt ?? row.occurredAt;
  const date = new Date(stamp);
  if (Number.isNaN(date.getTime())) return "Dose";
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Europe/London",
  }).format(date);
}

function parseOutcome(value: string): MedicationOutcome {
  if (
    value === "given" ||
    value === "refused" ||
    value === "omitted" ||
    value === "withheld" ||
    value === "error" ||
    value === "prn"
  ) {
    return value;
  }
  throw new RecordBodyValidationError("Choose an outcome.");
}

function parseOccurredAt(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new RecordBodyValidationError("Enter a valid date and time.");
  return new Date(parsed).toISOString();
}

function parseDate(value: string): Date {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new RecordBodyValidationError("Enter a valid week start.");
  return new Date(parsed);
}

function mondayOf(date: Date): Date {
  const local = new Date(date);
  const day = local.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  local.setUTCDate(local.getUTCDate() + diff);
  local.setUTCHours(0, 0, 0, 0);
  return local;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function londonDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(date);
}

function asBody(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function assertCareAccess(context: RequestContext) {
  if (!careRoles.has(context.role)) throw new AccessDeniedError();
}
