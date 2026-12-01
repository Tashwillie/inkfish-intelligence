// FR-AUD-1. Identifiers only. Do not add a column for record text, names or notes.

import { randomUUID } from "node:crypto";
import type { RequestContext, RequestDb } from "../tenancy/public";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const objectTypePattern = /^[a-z][a-z0-9_]{0,40}$/;
const tokenPattern = /^[A-Za-z0-9._:-]{1,80}$/;
const ipPattern = /^[0-9a-f:.]+$/i;

export const auditActions = ["read", "write"] as const;
export const actorTypes = ["user", "api", "mcp", "system"] as const;

export type AuditAction = (typeof auditActions)[number];
export type ActorType = (typeof actorTypes)[number];

export type NewAuditEvent = {
  actorType: ActorType;
  action: AuditAction;
  objectType: string;
  objectId: string;
  homeId: string | null;
  authorityId: string | null;
  clientId: string | null;
  ip: string | null;
  requestId: string | null;
};

export class AuditEventInvalidError extends Error {
  constructor() {
    super("Audit event is not valid.");
    this.name = "AuditEventInvalidError";
  }
}

export function cleanIp(value: string | undefined): string | null {
  if (!value || value.length > 45 || !ipPattern.test(value)) return null;
  return value;
}

export function cleanToken(value: string | undefined): string | null {
  if (!value || !tokenPattern.test(value)) return null;
  return value;
}

export function prepareAuditEvent(context: RequestContext, event: NewAuditEvent): NewAuditEvent {
  const row = normalise(context, event);
  return {
    actorType: row.actorType,
    action: row.action,
    objectType: row.objectType,
    objectId: row.objectId,
    homeId: row.homeId,
    authorityId: row.authorityId,
    clientId: row.clientId,
    ip: row.ip,
    requestId: row.requestId,
  };
}

export async function recordAudit(
  db: RequestDb,
  context: RequestContext,
  event: NewAuditEvent,
): Promise<string> {
  const row = normalise(context, event);
  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO audit_event (
      id, tenant_id, actor_id, actor_type, client_id, action,
      object_type, object_id, home_id, authority_id, ip, request_id
    ) VALUES (
      ${id}::uuid,
      ${row.tenantId}::uuid,
      ${row.actorId}::uuid,
      ${row.actorType},
      ${row.clientId},
      ${row.action},
      ${row.objectType},
      ${row.objectId}::uuid,
      ${row.homeId}::uuid,
      ${row.authorityId}::uuid,
      ${row.ip}::inet,
      ${row.requestId}
    )
  `;
  return id;
}

function normalise(context: RequestContext, event: NewAuditEvent) {
  const tenantId = requiredUuid(context.tenantId);
  const actorId = requiredUuid(context.userId);
  if (!actorTypes.includes(event.actorType) || !auditActions.includes(event.action)) {
    throw new AuditEventInvalidError();
  }
  if (!objectTypePattern.test(event.objectType)) throw new AuditEventInvalidError();
  return {
    tenantId,
    actorId,
    actorType: event.actorType,
    action: event.action,
    objectType: event.objectType,
    objectId: requiredUuid(event.objectId),
    homeId: optionalUuid(event.homeId),
    authorityId: optionalUuid(event.authorityId),
    clientId: optionalToken(event.clientId),
    ip: event.ip === null ? null : cleanIp(event.ip),
    requestId: optionalToken(event.requestId),
  };
}

function requiredUuid(value: string): string {
  if (!uuidPattern.test(value)) throw new AuditEventInvalidError();
  return value.toLowerCase();
}

function optionalUuid(value: string | null): string | null {
  if (value === null) return null;
  return requiredUuid(value);
}

function optionalToken(value: string | null): string | null {
  if (value === null) return null;
  if (!tokenPattern.test(value)) throw new AuditEventInvalidError();
  return value;
}
