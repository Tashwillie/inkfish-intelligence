// T-023. FR-CHD-1, FR-CHD-2. Young people list and chronology from signed records.

import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8 } from "./field-crypto";
import { ensureTenantFieldKeys } from "./tenant-keys";

export type YoungPersonSummary = {
  id: string;
  pseudonymousId: string;
  preferredName: string;
  legalName: string;
  homeId: string;
  homeName: string;
  ageYears: number | null;
  legalStatus: string;
  admittedAt: string;
  leftAt: string | null;
  authorityName: string | null;
  placedAt: string | null;
};

export type ChronologyEntry = {
  id: string;
  type: string;
  occurredAt: string;
  summary: string;
  standards: readonly string[];
};

export type YoungPersonRecord = {
  person: YoungPersonSummary;
  chronology: readonly ChronologyEntry[];
};

export type YoungPeopleList = {
  people: readonly YoungPersonSummary[];
};

export type YoungPeopleFilter = {
  status?: "current" | "former" | "all";
  homeId?: string;
  type?: string;
  from?: string;
  to?: string;
};

const careRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listYoungPeople(
  db: RequestDb,
  context: RequestContext,
  filter: YoungPeopleFilter = {},
): Promise<YoungPeopleList> {
  assertCareAccess(context);
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const status = filter.status ?? "current";
  const homeId = filter.homeId && uuidPattern.test(filter.homeId) ? filter.homeId.toLowerCase() : null;

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      pseudonymous_id: string;
      preferred_name_enc: Buffer;
      legal_name_enc: Buffer;
      dob_enc: Buffer;
      home_id: string;
      home_name: string;
      legal_status: string;
      admitted_at: Date;
      left_at: Date | null;
      authority_name: string | null;
      placed_at: Date | null;
    }>
  >`
    SELECT
      c.id::text,
      c.pseudonymous_id,
      c.preferred_name_enc,
      c.legal_name_enc,
      c.dob_enc,
      c.home_id::text,
      h.name AS home_name,
      c.legal_status,
      c.admitted_at,
      c.left_at,
      a.name AS authority_name,
      p.started_at AS placed_at
    FROM child AS c
    JOIN home AS h ON h.id = c.home_id
    LEFT JOIN LATERAL (
      SELECT started_at, authority_id
      FROM placement
      WHERE child_id = c.id
        AND (ended_at IS NULL OR ended_at > now())
      ORDER BY started_at DESC
      LIMIT 1
    ) AS p ON true
    LEFT JOIN authority AS a ON a.id = p.authority_id
    WHERE (
      ${status}::text = 'all'
      OR (${status}::text = 'current' AND c.left_at IS NULL)
      OR (${status}::text = 'former' AND c.left_at IS NOT NULL)
    )
    AND (
      ${homeId}::text IS NULL
      OR c.home_id = ${homeId}::uuid
    )
    ORDER BY h.name, c.pseudonymous_id
  `;

  return {
    people: rows.map((row) => toSummary(row, keys.dataKey)),
  };
}

export async function getYoungPersonSummary(
  db: RequestDb,
  context: RequestContext,
  childId: string,
): Promise<YoungPersonSummary> {
  assertCareAccess(context);
  if (!uuidPattern.test(childId)) throw new AccessDeniedError();
  const keys = await ensureTenantFieldKeys(db, context.tenantId);

  const people = await db.$queryRaw<
    Array<{
      id: string;
      pseudonymous_id: string;
      preferred_name_enc: Buffer;
      legal_name_enc: Buffer;
      dob_enc: Buffer;
      home_id: string;
      home_name: string;
      legal_status: string;
      admitted_at: Date;
      left_at: Date | null;
      authority_name: string | null;
      placed_at: Date | null;
    }>
  >`
    SELECT
      c.id::text,
      c.pseudonymous_id,
      c.preferred_name_enc,
      c.legal_name_enc,
      c.dob_enc,
      c.home_id::text,
      h.name AS home_name,
      c.legal_status,
      c.admitted_at,
      c.left_at,
      a.name AS authority_name,
      p.started_at AS placed_at
    FROM child AS c
    JOIN home AS h ON h.id = c.home_id
    LEFT JOIN LATERAL (
      SELECT started_at, authority_id
      FROM placement
      WHERE child_id = c.id
        AND (ended_at IS NULL OR ended_at > now())
      ORDER BY started_at DESC
      LIMIT 1
    ) AS p ON true
    LEFT JOIN authority AS a ON a.id = p.authority_id
    WHERE c.id = ${childId.toLowerCase()}::uuid
  `;
  const row = people[0];
  if (!row) throw new AccessDeniedError();
  return toSummary(row, keys.dataKey);
}

export async function getYoungPerson(
  db: RequestDb,
  context: RequestContext,
  childId: string,
  filter: YoungPeopleFilter = {},
): Promise<YoungPersonRecord> {
  const person = await getYoungPersonSummary(db, context, childId);

  const type = filter.type && filter.type.length > 0 ? filter.type : null;
  const from = filter.from && !Number.isNaN(Date.parse(filter.from)) ? filter.from : null;
  const to = filter.to && !Number.isNaN(Date.parse(filter.to)) ? filter.to : null;

  const chronology = await db.$queryRaw<
    Array<{ id: string; type: string; occurred_at: Date; body: unknown; standards: string[] | null }>
  >`
    SELECT
      r.id::text,
      r.type,
      r.occurred_at,
      v.body,
      COALESCE(
        (
          SELECT array_agg(rs.standard_code ORDER BY rs.standard_code)
          FROM record_standard AS rs
          WHERE rs.record_id = r.id
        ),
        ARRAY[]::text[]
      ) AS standards
    FROM care_record AS r
    JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = r.current_version
    WHERE r.child_id = ${childId.toLowerCase()}::uuid
      AND r.status = 'signed'
      AND (${type}::text IS NULL OR r.type = ${type})
      AND (${from}::text IS NULL OR r.occurred_at >= ${from}::timestamptz)
      AND (${to}::text IS NULL OR r.occurred_at <= ${to}::timestamptz)
    ORDER BY r.occurred_at DESC, r.id
  `;

  return {
    person,
    chronology: chronology.map((entry) => ({
      id: entry.id,
      type: entry.type,
      occurredAt: entry.occurred_at.toISOString(),
      summary: summaryFromBody(entry.type, entry.body),
      standards: entry.standards ?? [],
    })),
  };
}

function assertCareAccess(context: RequestContext) {
  if (!careRoles.has(context.role)) throw new AccessDeniedError();
}

function toSummary(
  row: {
    id: string;
    pseudonymous_id: string;
    preferred_name_enc: Buffer;
    legal_name_enc: Buffer;
    dob_enc: Buffer;
    home_id: string;
    home_name: string;
    legal_status: string;
    admitted_at: Date;
    left_at: Date | null;
    authority_name: string | null;
    placed_at: Date | null;
  },
  dataKey: Buffer,
): YoungPersonSummary {
  const dob = decryptUtf8(Buffer.from(row.dob_enc), dataKey);
  return {
    id: row.id,
    pseudonymousId: row.pseudonymous_id,
    preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), dataKey),
    legalName: decryptUtf8(Buffer.from(row.legal_name_enc), dataKey),
    homeId: row.home_id,
    homeName: row.home_name,
    ageYears: ageYears(dob),
    legalStatus: labelStatus(row.legal_status),
    admittedAt: row.admitted_at.toISOString(),
    leftAt: row.left_at ? row.left_at.toISOString() : null,
    authorityName: row.authority_name,
    placedAt: row.placed_at ? row.placed_at.toISOString() : null,
  };
}

function ageYears(dobIsoDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobIsoDate.trim());
  if (!match) return null;
  const born = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(born.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - born.getUTCFullYear();
  const month = now.getUTCMonth() - born.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < born.getUTCDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

function labelStatus(status: string): string {
  if (status === "looked_after") return "Looked after";
  if (status === "interim_care_order") return "Interim care order";
  if (status === "full_care_order") return "Full care order";
  if (status === "section_20") return "Section 20";
  return "Other";
}

function summaryFromBody(type: string, body: unknown): string {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return recordTypeLabel(type);
  const record = body as Record<string, unknown>;
  for (const key of ["what_happened", "summary", "child_words", "medication_name"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim().length > 0) return value.trim();
  }
  return recordTypeLabel(type);
}

export function recordTypeLabel(type: string): string {
  return type.replaceAll("_", " ");
}
