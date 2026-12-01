// T-062. FR-CMP-2 / FR-CMP-3. Nightly and on-save checks write result history and actions.
// Operational due dates (7 days for red, 14 for amber) are not regulation timescales.

import { randomUUID } from "node:crypto";
import { RULE_PACK_ID, RULE_PACK_VERSION, addDays } from "@inkfish/rules";
import { recordAudit } from "../audit/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { actionDueDays, judgeFacts, type ComplianceFacts, type Judgement } from "./judge";

export interface ComplianceRunSummary {
  runId: string;
  results: number;
  opened: number;
  closed: number;
}

export async function runNightlyCompliance(
  db: RequestDb,
  context: RequestContext,
  now = new Date(),
): Promise<ComplianceRunSummary> {
  const today = londonDay(now);
  const facts = await loadFacts(db, today, addDays(today, -1), previousMonth(today));
  return persistJudgements(db, context, facts, "nightly");
}

export async function runOnSave(
  db: RequestDb,
  context: RequestContext,
  input: { recordType: string; childId: string; homeId: string; occurredAt: string },
): Promise<ComplianceRunSummary | null> {
  if (input.recordType !== "daily_log") return null;
  const today = londonDay(new Date());
  const day = londonDay(new Date(input.occurredAt));
  const logs = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text
    FROM care_record
    WHERE child_id = ${input.childId}::uuid
      AND type = 'daily_log'
      AND status = 'signed'
      AND (occurred_at AT TIME ZONE 'Europe/London')::date = ${day}::date
  `;
  const plans = await db.$queryRaw<Array<{ id: string; review_due: Date | string | null }>>`
    SELECT id::text, review_due
    FROM plan
    WHERE child_id = ${input.childId}::uuid
    ORDER BY version DESC
    LIMIT 1
  `;
  const plan = plans[0];
  const facts: ComplianceFacts = {
    today,
    logDay: day,
    children: [
      {
        id: input.childId,
        homeId: input.homeId,
        dailyLogIds: logs.map((row) => row.id),
        planDueOn: plan?.review_due ? dateOnly(plan.review_due) : null,
        planId: plan?.id ?? null,
      },
    ],
    homes: [],
  };
  return persistJudgements(db, context, facts, "on_save");
}

export async function persistJudgements(
  db: RequestDb,
  context: RequestContext,
  facts: ComplianceFacts,
  trigger: "nightly" | "on_save",
): Promise<ComplianceRunSummary> {
  const packId = await ensurePack(db, context);
  const runId = randomUUID();
  await db.$executeRaw`
    INSERT INTO rule_run (id, tenant_id, pack_version_id, trigger, started_at, finished_at, created_by)
    VALUES (
      ${runId}::uuid,
      ${context.tenantId}::uuid,
      ${packId}::uuid,
      ${trigger},
      now(),
      now(),
      ${context.userId}::uuid
    )
  `;
  const judgements = judgeFacts(facts);
  let opened = 0;
  let closed = 0;
  for (const judgement of judgements) {
    const resultId = randomUUID();
    const evidence = judgement.outcome.evidenceRecordIds;
    await db.$executeRaw`
      INSERT INTO rule_result (
        id, tenant_id, run_id, rule_code, regulation_reference, scope_type, scope_id, home_id,
        status, explanation, evidence_record_ids, created_by
      ) VALUES (
        ${resultId}::uuid,
        ${context.tenantId}::uuid,
        ${runId}::uuid,
        ${judgement.ruleCode},
        ${judgement.regulationReference},
        ${judgement.scopeType},
        ${judgement.scopeId}::uuid,
        ${judgement.homeId}::uuid,
        ${judgement.outcome.status},
        ${judgement.outcome.explanation},
        ${evidence}::uuid[],
        ${context.userId}::uuid
      )
    `;
    const changed = await reconcileAction(db, context, judgement, resultId, facts.today);
    opened += changed.opened;
    closed += changed.closed;
  }
  await recordAudit(db, context, {
    actorType: "user",
    action: "write",
    objectType: "rule_run",
    objectId: runId,
    homeId: null,
    authorityId: null,
    clientId: null,
    ip: null,
    requestId: null,
  });
  return { runId, results: judgements.length, opened, closed };
}

async function reconcileAction(
  db: RequestDb,
  context: RequestContext,
  judgement: Judgement,
  resultId: string,
  today: string,
): Promise<{ opened: number; closed: number }> {
  const open = await db.$queryRaw<Array<{ id: string }>>`
    SELECT a.id::text
    FROM compliance_action AS a
    JOIN rule_result AS r ON r.id = a.source_id
    WHERE a.status = 'open'
      AND a.source = 'rule_result'
      AND r.rule_code = ${judgement.ruleCode}
      AND r.scope_type = ${judgement.scopeType}
      AND r.scope_id = ${judgement.scopeId}::uuid
  `;
  if (judgement.outcome.status === "green") {
    if (open.length === 0) return { opened: 0, closed: 0 };
    await db.$executeRaw`
      UPDATE compliance_action
      SET status = 'closed', closed_at = now(), closed_evidence = ${resultId}
      WHERE id = ANY(${open.map((row) => row.id)}::uuid[])
        AND status = 'open'
    `;
    return { opened: 0, closed: open.length };
  }
  if (open.length > 0) return { opened: 0, closed: 0 };
  const days = actionDueDays(judgement.outcome.status);
  if (days === null) return { opened: 0, closed: 0 };
  const owner = await actionOwner(db, judgement.homeId, context.userId);
  await db.$executeRaw`
    INSERT INTO compliance_action (
      id, tenant_id, home_id, source, source_id, owner_id, due_at, status, created_by
    ) VALUES (
      ${randomUUID()}::uuid,
      ${context.tenantId}::uuid,
      ${judgement.homeId}::uuid,
      'rule_result',
      ${resultId}::uuid,
      ${owner}::uuid,
      ${`${addDays(today, days)}T12:00:00.000Z`}::timestamptz,
      'open',
      ${context.userId}::uuid
    )
  `;
  return { opened: 1, closed: 0 };
}

async function actionOwner(db: RequestDb, homeId: string, fallbackUserId: string): Promise<string> {
  const rows = await db.$queryRaw<Array<{ rm_user_id: string | null }>>`
    SELECT rm_user_id::text FROM home WHERE id = ${homeId}::uuid LIMIT 1
  `;
  return rows[0]?.rm_user_id ?? fallbackUserId;
}

async function ensurePack(db: RequestDb, context: RequestContext): Promise<string> {
  const existing = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text
    FROM rule_pack_version
    WHERE pack_id = ${RULE_PACK_ID} AND version = ${RULE_PACK_VERSION}
    LIMIT 1
  `;
  if (existing[0]) return existing[0].id;
  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO rule_pack_version (id, tenant_id, pack_id, version, created_by)
    VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${RULE_PACK_ID},
      ${RULE_PACK_VERSION},
      ${context.userId}::uuid
    )
  `;
  return id;
}

async function loadFacts(
  db: RequestDb,
  today: string,
  logDay: string,
  reg44Month: string,
): Promise<ComplianceFacts> {
  const children = await db.$queryRaw<
    Array<{
      id: string;
      home_id: string;
      plan_id: string | null;
      review_due: Date | string | null;
      log_ids: string[] | null;
    }>
  >`
    SELECT
      c.id::text,
      c.home_id::text,
      p.id::text AS plan_id,
      p.review_due,
      logs.ids AS log_ids
    FROM child AS c
    LEFT JOIN LATERAL (
      SELECT id, review_due
      FROM plan
      WHERE child_id = c.id
      ORDER BY version DESC
      LIMIT 1
    ) AS p ON true
    LEFT JOIN LATERAL (
      SELECT array_agg(r.id::text) AS ids
      FROM care_record AS r
      WHERE r.child_id = c.id
        AND r.type = 'daily_log'
        AND r.status = 'signed'
        AND (r.occurred_at AT TIME ZONE 'Europe/London')::date = ${logDay}::date
    ) AS logs ON true
    WHERE c.left_at IS NULL
    ORDER BY c.id
  `;
  const homes = await db.$queryRaw<
    Array<{
      id: string;
      next_due: Date | string | null;
      supervision_id: string | null;
      certs: number;
      overdue: boolean;
      expiring: boolean;
      evidence_ids: string[] | null;
      reg44_ids: string[] | null;
    }>
  >`
    SELECT
      h.id::text,
      sup.next_due,
      sup.id::text AS supervision_id,
      COALESCE(training.certs, 0)::int AS certs,
      COALESCE(training.overdue, false) AS overdue,
      COALESCE(training.expiring, false) AS expiring,
      training.evidence_ids,
      reg44.ids AS reg44_ids
    FROM home AS h
    LEFT JOIN LATERAL (
      SELECT s.id, s.next_due
      FROM supervision AS s
      JOIN staff_member AS sm ON sm.id = s.staff_id
      WHERE h.id = ANY (sm.home_ids)
        AND sm.leave_date IS NULL
      ORDER BY s.next_due
      LIMIT 1
    ) AS sup ON true
    LEFT JOIN LATERAL (
      SELECT
        count(cert.id)::int AS certs,
        bool_or(cert.expires_at < now()) AS overdue,
        bool_or(cert.expires_at <= now() + interval '30 days' AND cert.expires_at >= now()) AS expiring,
        array_agg(cert.id::text) FILTER (WHERE cert.id IS NOT NULL) AS evidence_ids
      FROM certificate AS cert
      JOIN course_attempt AS a ON a.id = cert.attempt_id
      JOIN staff_member AS sm ON sm.user_id = a.user_id
      WHERE h.id = ANY (sm.home_ids)
        AND sm.leave_date IS NULL
    ) AS training ON true
    LEFT JOIN LATERAL (
      SELECT array_agg(v.id::text) AS ids
      FROM reg44_visit AS v
      WHERE v.home_id = h.id
        AND to_char(v.visited_on, 'YYYY-MM') = ${reg44Month}
        AND v.report_received_on IS NOT NULL
    ) AS reg44 ON true
    ORDER BY h.id
  `;
  return {
    today,
    logDay,
    children: children.map((row) => ({
      id: row.id,
      homeId: row.home_id,
      dailyLogIds: row.log_ids ?? [],
      planDueOn: row.review_due ? dateOnly(row.review_due) : null,
      planId: row.plan_id,
    })),
    homes: homes.map((row) => ({
      id: row.id,
      supervisionDueOn: row.next_due ? dateOnly(row.next_due) : null,
      supervisionId: row.supervision_id,
      trainingState: trainingState(row.certs, row.overdue, row.expiring),
      trainingEvidenceIds: row.evidence_ids ?? [],
      reg44Month,
      reg44ReportIds: row.reg44_ids ?? [],
    })),
  };
}

function trainingState(
  certs: number,
  overdue: boolean,
  expiring: boolean,
): "in_date" | "expiring" | "overdue" | null {
  if (certs === 0) return null;
  if (overdue) return "overdue";
  if (expiring) return "expiring";
  return "in_date";
}

export function previousMonth(today: string): string {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const date = new Date(Date.UTC(year, month - 2, 1));
  return date.toISOString().slice(0, 7);
}

export function londonDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function dateOnly(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}
