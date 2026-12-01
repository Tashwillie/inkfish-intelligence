// T-066. FR-CMP-4. DECISION-12.
// The registered manager records the visit. The independent person does not sign in.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export interface Reg44VisitRow {
  id: string;
  homeId: string;
  visitedOn: string;
  visitorName: string;
  visitType: "announced" | "unannounced";
  childrenSpokenTo: number;
  childrenLivingThere: number;
  reportReceivedOn: string | null;
  sentToOfstedOn: string | null;
  recommendations: readonly Reg44RecommendationRow[];
}

export interface Reg44RecommendationRow {
  id: string;
  body: string;
  standardCode: string;
  ownerId: string;
  dueOn: string;
  response: string | null;
  status: "open" | "in_progress" | "closed";
  actionId: string | null;
}

export interface LogVisitInput {
  homeId: string;
  visitedOn: string;
  visitorName: string;
  visitType: string;
  childrenSpokenTo: number;
  childrenLivingThere: number;
  reportReceivedOn?: string | null;
  sentToOfstedOn?: string | null;
}

export interface RecommendationInput {
  body: string;
  standardCode: string;
  ownerId: string;
  dueOn: string;
}

const managerRoles = new Set(["registered_manager", "responsible_individual"]);
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class Reg44ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Reg44ValidationError";
  }
}

export async function listReg44Visits(db: RequestDb, context: RequestContext): Promise<Reg44VisitRow[]> {
  assertManager(context);
  const visits = await db.$queryRaw<VisitSql[]>`
    SELECT
      id::text, home_id::text, visited_on, visitor_name, visit_type,
      children_spoken_to, children_living_there, report_received_on, sent_to_ofsted_on
    FROM reg44_visit
    ORDER BY visited_on DESC, id
  `;
  const recommendations = await db.$queryRaw<RecommendationSql[]>`
    SELECT
      id::text, visit_id::text, body, standard_code, owner_id::text, due_on, response, status, action_id::text
    FROM reg44_recommendation
    ORDER BY due_on, id
  `;
  return visits.map((visit) => ({
    ...mapVisit(visit),
    recommendations: recommendations.filter((item) => item.visit_id === visit.id).map(mapRecommendation),
  }));
}

export async function logReg44Visit(
  db: RequestDb,
  context: RequestContext,
  input: LogVisitInput,
): Promise<Reg44VisitRow> {
  assertManager(context);
  if (!uuidPattern.test(input.homeId)) throw new Reg44ValidationError("Choose a home.");
  const visitedOn = requireDate(input.visitedOn, "Enter the visit date.");
  const reportReceivedOn = optionalDate(input.reportReceivedOn, "Enter the date the report was received.");
  const sentToOfstedOn = optionalDate(input.sentToOfstedOn, "Enter the date the report was sent to Ofsted.");
  const visitorName = input.visitorName.trim();
  if (visitorName.length < 1 || visitorName.length > 120) {
    throw new Reg44ValidationError("Enter the visitor's name.");
  }
  if (input.visitType !== "announced" && input.visitType !== "unannounced") {
    throw new Reg44ValidationError("Say whether the visit was announced or unannounced.");
  }
  if (!Number.isInteger(input.childrenSpokenTo) || !Number.isInteger(input.childrenLivingThere)) {
    throw new Reg44ValidationError("Enter how many children live there and how many were spoken to.");
  }
  const home = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text FROM home WHERE id = ${input.homeId.toLowerCase()}::uuid LIMIT 1
  `;
  if (!home[0]) throw new AccessDeniedError();
  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO reg44_visit (
      id, tenant_id, home_id, visited_on, visitor_name, visit_type,
      children_spoken_to, children_living_there, report_received_on, sent_to_ofsted_on, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${input.homeId.toLowerCase()}::uuid,
      ${visitedOn}::date,
      ${visitorName},
      ${input.visitType},
      ${input.childrenSpokenTo},
      ${input.childrenLivingThere},
      ${reportReceivedOn}::date,
      ${sentToOfstedOn}::date,
      ${context.userId}::uuid
    )
  `;
  const saved = await listReg44Visits(db, context);
  const row = saved.find((item) => item.id === id);
  if (!row) throw new AccessDeniedError();
  return row;
}

export async function addReg44Recommendation(
  db: RequestDb,
  context: RequestContext,
  visitId: string,
  input: RecommendationInput,
): Promise<Reg44RecommendationRow> {
  assertManager(context);
  if (!uuidPattern.test(visitId) || !uuidPattern.test(input.ownerId)) throw new Reg44ValidationError("Choose a visit and an owner.");
  if (!/^QS[1-9]$/.test(input.standardCode)) throw new Reg44ValidationError("Choose a Quality Standard.");
  const body = input.body.trim();
  if (body.length < 1 || body.length > 2000) throw new Reg44ValidationError("Write the recommendation.");
  const dueOn = requireDate(input.dueOn, "Enter a due date.");
  const visit = await db.$queryRaw<Array<{ id: string; home_id: string }>>`
    SELECT id::text, home_id::text FROM reg44_visit WHERE id = ${visitId.toLowerCase()}::uuid LIMIT 1
  `;
  const found = visit[0];
  if (!found) throw new AccessDeniedError();
  const actionId = randomUUID();
  const recommendationId = randomUUID();
  await db.$executeRaw`
    INSERT INTO compliance_action (
      id, tenant_id, home_id, source, source_id, owner_id, due_at, status, created_by
    ) VALUES (
      ${actionId}::uuid,
      ${context.tenantId}::uuid,
      ${found.home_id}::uuid,
      'reg44',
      ${recommendationId}::uuid,
      ${input.ownerId.toLowerCase()}::uuid,
      ${`${dueOn}T12:00:00.000Z`}::timestamptz,
      'open',
      ${context.userId}::uuid
    )
  `;
  await db.$executeRaw`
    INSERT INTO reg44_recommendation (
      id, tenant_id, visit_id, home_id, body, standard_code, owner_id, due_on, status, action_id, created_by
    ) VALUES (
      ${recommendationId}::uuid,
      ${context.tenantId}::uuid,
      ${found.id}::uuid,
      ${found.home_id}::uuid,
      ${body},
      ${input.standardCode},
      ${input.ownerId.toLowerCase()}::uuid,
      ${dueOn}::date,
      'open',
      ${actionId}::uuid,
      ${context.userId}::uuid
    )
  `;
  return {
    id: recommendationId,
    body,
    standardCode: input.standardCode,
    ownerId: input.ownerId.toLowerCase(),
    dueOn,
    response: null,
    status: "open",
    actionId,
  };
}

type VisitSql = {
  id: string;
  home_id: string;
  visited_on: Date | string;
  visitor_name: string;
  visit_type: "announced" | "unannounced";
  children_spoken_to: number;
  children_living_there: number;
  report_received_on: Date | string | null;
  sent_to_ofsted_on: Date | string | null;
};

type RecommendationSql = {
  id: string;
  visit_id: string;
  body: string;
  standard_code: string;
  owner_id: string;
  due_on: Date | string;
  response: string | null;
  status: "open" | "in_progress" | "closed";
  action_id: string | null;
};

function mapVisit(row: VisitSql): Omit<Reg44VisitRow, "recommendations"> {
  return {
    id: row.id,
    homeId: row.home_id,
    visitedOn: dateOnly(row.visited_on),
    visitorName: row.visitor_name,
    visitType: row.visit_type,
    childrenSpokenTo: row.children_spoken_to,
    childrenLivingThere: row.children_living_there,
    reportReceivedOn: row.report_received_on ? dateOnly(row.report_received_on) : null,
    sentToOfstedOn: row.sent_to_ofsted_on ? dateOnly(row.sent_to_ofsted_on) : null,
  };
}

function mapRecommendation(row: RecommendationSql): Reg44RecommendationRow {
  return {
    id: row.id,
    body: row.body,
    standardCode: row.standard_code,
    ownerId: row.owner_id,
    dueOn: dateOnly(row.due_on),
    response: row.response,
    status: row.status,
    actionId: row.action_id,
  };
}

function requireDate(value: string, message: string): string {
  if (!datePattern.test(value)) throw new Reg44ValidationError(message);
  return value;
}

function optionalDate(value: string | null | undefined, message: string): string | null {
  if (value === undefined || value === null || value.trim() === "") return null;
  return requireDate(value, message);
}

function dateOnly(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function assertManager(context: RequestContext) {
  if (!managerRoles.has(context.role)) throw new AccessDeniedError();
}
