// T-044. FR-WF-3 / FR-INT-3. CSV import with validation report; nothing written until confirm.

import { randomUUID } from "node:crypto";
import { saveDailyLogDraft } from "../care/public";
import { decryptUtf8, encryptSearchable, ensureTenantFieldKeys } from "../child/public";
import { AccessDeniedError, ensureUserForImport } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { headerIndex, splitCsvLine, splitCsvLines } from "./csv";

export type ImportType = "staff" | "training" | "children" | "historic_records";

export type ImportReportRow = {
  line: number;
  ok: boolean;
  message: string;
};

export type ImportReport = {
  accepted: number;
  rejected: number;
  rows: readonly ImportReportRow[];
  summary: string;
};

export type DataImportSummary = {
  id: string;
  type: ImportType;
  status: string;
  fileName: string | null;
  report: ImportReport;
  createdAt: string;
  confirmedAt: string | null;
};

export type DataImportDetail = DataImportSummary & {
  stagedCount: number;
  canConfirm: boolean;
  confirmBlockedReason: string | null;
};

export class ImportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportValidationError";
  }
}

const importerRoles = new Set(["tenant_admin", "registered_manager", "responsible_individual"]);
const careWriterRoles = new Set(["registered_manager", "responsible_individual"]);
const staffRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listImports(db: RequestDb, context: RequestContext): Promise<DataImportSummary[]> {
  assertImporter(context);
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      type: string;
      status: string;
      file_name: string | null;
      report: unknown;
      created_at: Date;
      confirmed_at: Date | null;
    }>
  >`
    SELECT id::text, type, status, file_name, report, created_at, confirmed_at
    FROM data_import
    ORDER BY created_at DESC, id
    LIMIT 30
  `;
  return rows.map(toSummary);
}

export async function getImport(
  db: RequestDb,
  context: RequestContext,
  importId: string,
): Promise<DataImportDetail> {
  assertImporter(context);
  if (!uuidPattern.test(importId)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      type: string;
      status: string;
      file_name: string | null;
      report: unknown;
      staged_rows: unknown;
      created_at: Date;
      confirmed_at: Date | null;
    }>
  >`
    SELECT id::text, type, status, file_name, report, staged_rows, created_at, confirmed_at
    FROM data_import
    WHERE id = ${importId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  const summary = toSummary(row);
  const staged = Array.isArray(row.staged_rows) ? row.staged_rows : [];
  const blocked = confirmBlockReason(context, summary.type, summary.status, summary.report);
  return {
    ...summary,
    stagedCount: staged.length,
    canConfirm: blocked === null,
    confirmBlockedReason: blocked,
  };
}

export async function createImport(
  db: RequestDb,
  context: RequestContext,
  input: { type: string; csv: string; fileName?: string },
): Promise<DataImportDetail> {
  assertImporter(context);
  const type = parseType(input.type);
  const csv = input.csv.trim();
  if (!csv) throw new ImportValidationError("Paste a CSV with a header and at least one row.");
  if ((type === "children" || type === "historic_records") && !careWriterRoles.has(context.role)) {
    throw new ImportValidationError(
      "Children and historic record imports need a registered manager or responsible individual.",
    );
  }

  const { report, staged } = await validateCsv(db, context, type, csv);
  const status = report.rejected === 0 && report.accepted > 0 ? "validated" : "invalid";
  const id = randomUUID();
  const reportJson = JSON.stringify(report);
  const stagedJson = JSON.stringify(staged);
  await db.$executeRaw`
    INSERT INTO data_import (
      id, tenant_id, type, status, file_name, report, staged_rows, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${type},
      ${status},
      ${input.fileName?.trim() || null},
      ${reportJson}::jsonb,
      ${stagedJson}::jsonb,
      ${context.userId}::uuid
    )
  `;

  return getImport(db, context, id);
}

export async function confirmImport(
  db: RequestDb,
  context: RequestContext,
  importId: string,
): Promise<DataImportDetail> {
  assertImporter(context);
  const detail = await getImport(db, context, importId);
  const blocked = confirmBlockReason(context, detail.type, detail.status, detail.report);
  if (blocked) throw new ImportValidationError(blocked);

  const rows = await db.$queryRaw<Array<{ staged_rows: unknown; type: string }>>`
    SELECT staged_rows, type FROM data_import WHERE id = ${importId.toLowerCase()}::uuid LIMIT 1
  `;
  const staged = Array.isArray(rows[0]?.staged_rows) ? (rows[0]!.staged_rows as Record<string, unknown>[]) : [];
  const type = parseType(String(rows[0]?.type ?? detail.type));

  if (type === "staff") await writeStaff(db, context, staged);
  else if (type === "training") await writeTraining(db, context, staged);
  else if (type === "children") await writeChildren(db, context, staged);
  else await writeHistoric(db, context, staged);

  await db.$executeRaw`
    UPDATE data_import
    SET
      status = 'confirmed',
      confirmed_at = now(),
      confirmed_by = ${context.userId}::uuid,
      updated_at = now()
    WHERE id = ${importId.toLowerCase()}::uuid
  `;
  return getImport(db, context, importId);
}

function confirmBlockReason(
  context: RequestContext,
  type: ImportType,
  status: string,
  report: ImportReport,
): string | null {
  if (status === "confirmed") return "This import is already confirmed.";
  if (status === "cancelled") return "This import was cancelled.";
  if (status !== "validated" || report.rejected > 0 || report.accepted === 0) {
    return "Only a fully valid import can be confirmed.";
  }
  if ((type === "children" || type === "historic_records") && !careWriterRoles.has(context.role)) {
    return "Children and historic records need a registered manager or responsible individual to confirm.";
  }
  return null;
}

async function validateCsv(
  db: RequestDb,
  context: RequestContext,
  type: ImportType,
  csv: string,
): Promise<{ report: ImportReport; staged: Record<string, unknown>[] }> {
  if (type === "staff") return validateStaff(db, context, csv);
  if (type === "training") return validateTraining(db, csv);
  if (type === "children") return validateChildren(db, csv);
  return validateHistoric(db, context, csv);
}

async function validateStaff(db: RequestDb, context: RequestContext, csv: string) {
  const required = [
    "email",
    "first_name",
    "last_name",
    "role",
    "home",
    "start_date",
  ] as const;
  const { header, lines } = parseHeader(csv, [...required, "external_id", "leave_date", "dbs_issue_date", "dbs_update_service", "qualifications"]);
  const homes = await homeMap(db);
  const knownEmails = await userEmails(db);
  const canCreateUsers = context.role === "tenant_admin" || context.role === "responsible_individual";
  const staged: Record<string, unknown>[] = [];
  const rows: ImportReportRow[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const line = i + 1;
    const cells = splitCsvLine(lines[i]!);
    const email = cell(cells, header, "email").toLowerCase();
    const firstName = cell(cells, header, "first_name");
    const lastName = cell(cells, header, "last_name");
    const role = cell(cells, header, "role").toLowerCase().replaceAll(" ", "_");
    const homeRaw = cell(cells, header, "home");
    const startDate = cell(cells, header, "start_date");
    const leaveDate = optionalCell(cells, header, "leave_date");
    const dbsIssue = optionalCell(cells, header, "dbs_issue_date");
    const dbsUpdate = optionalCell(cells, header, "dbs_update_service").toLowerCase();
    const quals = optionalCell(cells, header, "qualifications");
    const homeId = resolveHome(homes, homeRaw);

    if (!email || !firstName || !lastName || !role || !homeRaw || !startDate) {
      rows.push({ line, ok: false, message: "Required staff fields are missing." });
      continue;
    }
    if (!staffRoles.has(role)) {
      rows.push({ line, ok: false, message: "Unknown role." });
      continue;
    }
    if (!homeId) {
      rows.push({ line, ok: false, message: "Unknown home." });
      continue;
    }
    if (!isDate(startDate)) {
      rows.push({ line, ok: false, message: "start_date must be YYYY-MM-DD." });
      continue;
    }
    if (leaveDate && !isDate(leaveDate)) {
      rows.push({ line, ok: false, message: "leave_date must be YYYY-MM-DD." });
      continue;
    }
    if (dbsIssue && !isDate(dbsIssue)) {
      rows.push({ line, ok: false, message: "dbs_issue_date must be YYYY-MM-DD." });
      continue;
    }
    if (!knownEmails.has(email) && !canCreateUsers) {
      rows.push({
        line,
        ok: false,
        message: "No user with that email. Invite them first, or confirm as tenant admin or responsible individual.",
      });
      continue;
    }
    staged.push({
      email,
      name: `${firstName} ${lastName}`.trim(),
      role,
      homeId,
      startDate,
      leaveDate: leaveDate || null,
      dbsIssueDate: dbsIssue || null,
      dbsUpdateService: dbsUpdate === "y" || dbsUpdate === "yes" || dbsUpdate === "true",
      qualifications: quals
        .split(/[|;]/)
        .map((part) => part.trim().toUpperCase())
        .filter((part) => part === "L3" || part === "L5"),
      externalId: optionalCell(cells, header, "external_id") || null,
      createUser: !knownEmails.has(email),
    });
    rows.push({ line, ok: true, message: "Ready to import." });
  }
  return finishReport(rows, staged, "staff");
}

async function validateTraining(db: RequestDb, csv: string) {
  const { header, lines } = parseHeader(csv, ["email", "type", "status", "due_by", "achieved_at"]);
  const staff = await staffByEmail(db);
  const staged: Record<string, unknown>[] = [];
  const rows: ImportReportRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const line = i + 1;
    const cells = splitCsvLine(lines[i]!);
    const email = cell(cells, header, "email").toLowerCase();
    const type = cell(cells, header, "type").toUpperCase();
    const status = cell(cells, header, "status").toLowerCase() || "required";
    const dueBy = optionalCell(cells, header, "due_by");
    const achievedAt = optionalCell(cells, header, "achieved_at");
    const staffId = staff.get(email);
    if (!email || !type) {
      rows.push({ line, ok: false, message: "email and type are required." });
      continue;
    }
    if (!staffId) {
      rows.push({ line, ok: false, message: "No staff member matches that email." });
      continue;
    }
    if (type !== "L3" && type !== "L5" && type !== "OTHER") {
      rows.push({ line, ok: false, message: "type must be L3, L5 or other." });
      continue;
    }
    const allowed = new Set(["required", "in_progress", "achieved", "overdue", "exempt"]);
    if (!allowed.has(status)) {
      rows.push({ line, ok: false, message: "Unknown qualification status." });
      continue;
    }
    if (status === "achieved" && !achievedAt) {
      rows.push({ line, ok: false, message: "achieved status needs achieved_at." });
      continue;
    }
    staged.push({
      staffId,
      type: type === "OTHER" ? "other" : type,
      status,
      dueBy: dueBy || null,
      achievedAt: achievedAt || null,
    });
    rows.push({ line, ok: true, message: "Ready to import." });
  }
  return finishReport(rows, staged, "training");
}

async function validateChildren(db: RequestDb, csv: string) {
  const { header, lines } = parseHeader(csv, [
    "preferred_name",
    "legal_name",
    "dob",
    "home",
    "legal_status",
    "admitted_at",
    "authority",
    "pseudonymous_id",
  ]);
  const homes = await homeMap(db);
  const authorities = await authorityMap(db);
  const staged: Record<string, unknown>[] = [];
  const rows: ImportReportRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const line = i + 1;
    const cells = splitCsvLine(lines[i]!);
    const preferred = cell(cells, header, "preferred_name");
    const legal = cell(cells, header, "legal_name");
    const dob = cell(cells, header, "dob");
    const homeRaw = cell(cells, header, "home");
    const legalStatus = cell(cells, header, "legal_status").toLowerCase().replaceAll(" ", "_") || "section_20";
    const admittedAt = cell(cells, header, "admitted_at");
    const authorityRaw = optionalCell(cells, header, "authority");
    const homeId = resolveHome(homes, homeRaw);
    const authorityId = authorityRaw ? resolveAuthority(authorities, authorityRaw) : null;
    if (!preferred || !legal || !dob || !homeRaw || !admittedAt) {
      rows.push({ line, ok: false, message: "Required child fields are missing." });
      continue;
    }
    if (!homeId) {
      rows.push({ line, ok: false, message: "Unknown home." });
      continue;
    }
    if (!isDate(dob)) {
      rows.push({ line, ok: false, message: "dob must be YYYY-MM-DD." });
      continue;
    }
    if (Number.isNaN(Date.parse(admittedAt))) {
      rows.push({ line, ok: false, message: "admitted_at must be a date or timestamp." });
      continue;
    }
    if (authorityRaw && !authorityId) {
      rows.push({ line, ok: false, message: "Unknown authority." });
      continue;
    }
    staged.push({
      preferredName: preferred,
      legalName: legal,
      dob,
      homeId,
      legalStatus,
      admittedAt: new Date(admittedAt).toISOString(),
      authorityId,
      pseudonymousId: optionalCell(cells, header, "pseudonymous_id") || null,
    });
    rows.push({ line, ok: true, message: "Ready to import." });
  }
  return finishReport(rows, staged, "children");
}

async function validateHistoric(db: RequestDb, context: RequestContext, csv: string) {
  const { header, lines } = parseHeader(csv, [
    "child",
    "home",
    "occurred_at",
    "what_happened",
    "standards",
    "type",
  ]);
  const children = await childLookups(db, context);
  const staged: Record<string, unknown>[] = [];
  const rows: ImportReportRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const line = i + 1;
    const cells = splitCsvLine(lines[i]!);
    const childRaw = cell(cells, header, "child");
    const homeRaw = optionalCell(cells, header, "home");
    const occurredAt = cell(cells, header, "occurred_at");
    const what = cell(cells, header, "what_happened");
    const standards = optionalCell(cells, header, "standards");
    const type = (optionalCell(cells, header, "type") || "daily_log").toLowerCase();
    if (!childRaw || !occurredAt || !what) {
      rows.push({ line, ok: false, message: "child, occurred_at and what_happened are required." });
      continue;
    }
    if (type !== "daily_log") {
      rows.push({ line, ok: false, message: "Only daily_log historic rows are supported in MVP." });
      continue;
    }
    if (Number.isNaN(Date.parse(occurredAt))) {
      rows.push({ line, ok: false, message: "occurred_at must be a date or timestamp." });
      continue;
    }
    const match = children.find((entry) => {
      if (entry.pseudonymousId.toLowerCase() === childRaw.toLowerCase()) return true;
      if (entry.preferredName.toLowerCase() === childRaw.toLowerCase()) {
        return !homeRaw || entry.homeName.toLowerCase() === homeRaw.toLowerCase();
      }
      return false;
    });
    if (!match) {
      rows.push({ line, ok: false, message: "Unknown young person." });
      continue;
    }
    staged.push({
      childId: match.id,
      occurredAt: new Date(occurredAt).toISOString(),
      whatHappened: what,
      standards: standards
        .split(/[|;,]/)
        .map((part) => part.trim())
        .filter(Boolean),
    });
    rows.push({ line, ok: true, message: "Ready to import as a draft daily log." });
  }
  return finishReport(rows, staged, "historic_records");
}

async function writeStaff(db: RequestDb, context: RequestContext, staged: Record<string, unknown>[]) {
  for (const row of staged) {
    const email = String(row.email);
    let userId: string | undefined;
    if (row.createUser) {
      const ensured = await ensureUserForImport(db, context, {
        email,
        name: String(row.name),
        role: String(row.role),
        homeId: String(row.homeId),
      });
      if (!ensured.ok) {
        throw new ImportValidationError(
          "Staff rows that create new users need a tenant admin or responsible individual.",
        );
      }
      userId = ensured.userId;
    } else {
      const existing = await db.$queryRaw<Array<{ id: string }>>`
        SELECT id::text FROM app_user WHERE lower(email) = ${email} LIMIT 1
      `;
      userId = existing[0]?.id;
      if (!userId) throw new ImportValidationError(`No user matches ${email}.`);
    }
    const staffExisting = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id::text FROM staff_member WHERE user_id = ${userId}::uuid LIMIT 1
    `;
    let staffId = staffExisting[0]?.id;
    if (!staffId) {
      staffId = randomUUID();
      await db.$executeRaw`
        INSERT INTO staff_member (
          id, tenant_id, user_id, role, home_ids, start_date, leave_date, dbs_issue_date, dbs_update_service, created_by
        ) VALUES (
          ${staffId}::uuid,
          ${context.tenantId}::uuid,
          ${userId}::uuid,
          ${String(row.role)},
          ARRAY[${String(row.homeId)}::uuid],
          ${String(row.startDate)}::date,
          ${row.leaveDate ? String(row.leaveDate) : null}::date,
          ${row.dbsIssueDate ? String(row.dbsIssueDate) : null}::date,
          ${Boolean(row.dbsUpdateService)},
          ${context.userId}::uuid
        )
      `;
    }
    const quals = Array.isArray(row.qualifications) ? row.qualifications : [];
    for (const qual of quals) {
      await db.$executeRaw`
        INSERT INTO qualification (
          id, tenant_id, staff_id, type, status, achieved_at, created_by
        ) VALUES (
          ${randomUUID()}::uuid,
          ${context.tenantId}::uuid,
          ${staffId}::uuid,
          ${String(qual)},
          'achieved',
          CURRENT_DATE,
          ${context.userId}::uuid
        )
      `;
    }
  }
}

async function writeTraining(db: RequestDb, context: RequestContext, staged: Record<string, unknown>[]) {
  for (const row of staged) {
    await db.$executeRaw`
      INSERT INTO qualification (
        id, tenant_id, staff_id, type, status, due_by, achieved_at, created_by
      ) VALUES (
        ${randomUUID()}::uuid,
        ${context.tenantId}::uuid,
        ${String(row.staffId)}::uuid,
        ${String(row.type)},
        ${String(row.status)},
        ${row.dueBy ? String(row.dueBy) : null}::date,
        ${row.achievedAt ? String(row.achievedAt) : null}::date,
        ${context.userId}::uuid
      )
    `;
  }
}

async function writeChildren(db: RequestDb, context: RequestContext, staged: Record<string, unknown>[]) {
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  let sequence = await nextChildSequence(db);
  for (const row of staged) {
    const id = randomUUID();
    const legal = encryptSearchable(String(row.legalName), keys);
    const preferred = encryptSearchable(String(row.preferredName), keys);
    const dob = encryptSearchable(String(row.dob), keys);
    const pseudo =
      typeof row.pseudonymousId === "string" && row.pseudonymousId
        ? row.pseudonymousId
        : `YP-${String(sequence).padStart(4, "0")}`;
    sequence += 1;
    await db.$executeRaw`
      INSERT INTO child (
        id, tenant_id, home_id, pseudonymous_id,
        legal_name_enc, legal_name_blind, preferred_name_enc, preferred_name_blind,
        dob_enc, dob_blind, legal_status, admitted_at, created_by
      ) VALUES (
        ${id}::uuid,
        ${context.tenantId}::uuid,
        ${String(row.homeId)}::uuid,
        ${pseudo},
        ${legal.ciphertext},
        ${legal.blind},
        ${preferred.ciphertext},
        ${preferred.blind},
        ${dob.ciphertext},
        ${dob.blind},
        ${String(row.legalStatus)},
        ${String(row.admittedAt)}::timestamptz,
        ${context.userId}::uuid
      )
    `;
    if (row.authorityId) {
      await db.$executeRaw`
        INSERT INTO placement (
          id, tenant_id, child_id, authority_id, started_at, created_by
        ) VALUES (
          ${randomUUID()}::uuid,
          ${context.tenantId}::uuid,
          ${id}::uuid,
          ${String(row.authorityId)}::uuid,
          ${String(row.admittedAt)}::timestamptz,
          ${context.userId}::uuid
        )
      `;
    }
  }
}

async function writeHistoric(db: RequestDb, context: RequestContext, staged: Record<string, unknown>[]) {
  for (const row of staged) {
    await saveDailyLogDraft(db, context, {
      childId: String(row.childId),
      occurredAt: String(row.occurredAt),
      whatHappened: String(row.whatHappened),
      standards: Array.isArray(row.standards) ? row.standards.map(String) : [],
    });
  }
}

async function nextChildSequence(db: RequestDb): Promise<number> {
  const rows = await db.$queryRaw<Array<{ count: bigint }>>`
    SELECT COUNT(*)::bigint AS count FROM child
  `;
  return Number(rows[0]?.count ?? 0n) + 1001;
}

async function homeMap(db: RequestDb) {
  const rows = await db.$queryRaw<Array<{ id: string; name: string }>>`
    SELECT id::text, name FROM home
  `;
  return rows;
}

async function authorityMap(db: RequestDb) {
  return db.$queryRaw<Array<{ id: string; name: string }>>`
    SELECT id::text, name FROM authority
  `;
}

async function staffByEmail(db: RequestDb) {
  const rows = await db.$queryRaw<Array<{ id: string; email: string }>>`
    SELECT sm.id::text, lower(u.email) AS email
    FROM staff_member AS sm
    JOIN app_user AS u ON u.id = sm.user_id
    WHERE sm.leave_date IS NULL
  `;
  return new Map(rows.map((row) => [row.email, row.id]));
}

async function userEmails(db: RequestDb) {
  const rows = await db.$queryRaw<Array<{ email: string }>>`
    SELECT lower(email) AS email FROM app_user
  `;
  return new Set(rows.map((row) => row.email));
}

async function childLookups(db: RequestDb, context: RequestContext) {
  const keys = await ensureTenantFieldKeys(db, context.tenantId);
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      pseudonymous_id: string;
      preferred_name_enc: Buffer;
      home_name: string;
    }>
  >`
    SELECT c.id::text, c.pseudonymous_id, c.preferred_name_enc, h.name AS home_name
    FROM child AS c
    JOIN home AS h ON h.id = c.home_id
    WHERE c.left_at IS NULL
  `;
  return rows.map((row) => ({
    id: row.id,
    pseudonymousId: row.pseudonymous_id,
    preferredName: decryptUtf8(Buffer.from(row.preferred_name_enc), keys.dataKey),
    homeName: row.home_name,
  }));
}

function resolveHome(homes: readonly { id: string; name: string }[], raw: string): string | null {
  if (!raw) return null;
  if (uuidPattern.test(raw)) {
    return homes.find((home) => home.id === raw.toLowerCase())?.id ?? null;
  }
  return homes.find((home) => home.name.toLowerCase() === raw.toLowerCase())?.id ?? null;
}

function resolveAuthority(
  authorities: readonly { id: string; name: string }[],
  raw: string,
): string | null {
  if (uuidPattern.test(raw)) {
    return authorities.find((item) => item.id === raw.toLowerCase())?.id ?? null;
  }
  return authorities.find((item) => item.name.toLowerCase() === raw.toLowerCase())?.id ?? null;
}

function parseHeader(csv: string, names: string[]) {
  const lines = splitCsvLines(csv);
  if (lines.length < 2) throw new ImportValidationError("CSV needs a header and at least one data row.");
  const header = splitCsvLine(lines[0]!).map((cell) => cell.toLowerCase());
  for (const name of names) {
    // optional names are fine; required checked per type
    void name;
  }
  return { header, lines };
}

function cell(cells: string[], header: string[], name: string): string {
  const index = headerIndex(header, name);
  return index >= 0 ? (cells[index] ?? "").trim() : "";
}

function optionalCell(cells: string[], header: string[], name: string): string {
  return cell(cells, header, name);
}

function isDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00.000Z`));
}

function finishReport(rows: ImportReportRow[], staged: Record<string, unknown>[], type: ImportType) {
  const accepted = rows.filter((row) => row.ok).length;
  const rejected = rows.filter((row) => !row.ok).length;
  const report: ImportReport = {
    accepted,
    rejected,
    rows,
    summary:
      rejected === 0 && accepted > 0
        ? `${accepted} ${type.replaceAll("_", " ")} row(s) ready. Confirm to write.`
        : `${rejected} row(s) failed. Nothing will be written until every row passes.`,
  };
  return { report, staged: rejected === 0 ? staged : [] };
}

function parseType(value: string): ImportType {
  if (
    value === "staff" ||
    value === "training" ||
    value === "children" ||
    value === "historic_records"
  ) {
    return value;
  }
  throw new ImportValidationError("Choose staff, training, children or historic_records.");
}

function assertImporter(context: RequestContext) {
  if (!importerRoles.has(context.role)) throw new AccessDeniedError();
}

function toSummary(row: {
  id: string;
  type: string;
  status: string;
  file_name: string | null;
  report: unknown;
  created_at: Date;
  confirmed_at: Date | null;
}): DataImportSummary {
  return {
    id: row.id,
    type: parseType(row.type),
    status: row.status,
    fileName: row.file_name,
    report: asReport(row.report),
    createdAt: row.created_at.toISOString(),
    confirmedAt: row.confirmed_at ? row.confirmed_at.toISOString() : null,
  };
}

function asReport(value: unknown): ImportReport {
  if (!value || typeof value !== "object") {
    return { accepted: 0, rejected: 0, rows: [], summary: "No report." };
  }
  const record = value as Partial<ImportReport>;
  return {
    accepted: Number(record.accepted ?? 0),
    rejected: Number(record.rejected ?? 0),
    rows: Array.isArray(record.rows) ? record.rows : [],
    summary: typeof record.summary === "string" ? record.summary : "No report.",
  };
}
