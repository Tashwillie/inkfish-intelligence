// T-101. FR-AUD-1. The viewer exports identifiers only.

import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

const readers = new Set(["responsible_individual", "tenant_admin", "registered_manager"]);

export type AuditRow = {
  id: string;
  at: string;
  actorType: string;
  action: string;
  objectType: string;
  objectId: string;
};

export function auditCsv(rows: readonly AuditRow[]): string {
  const lines = ["at,actor_type,action,object_type,object_id"];
  for (const row of rows) {
    lines.push([row.at, row.actorType, row.action, row.objectType, row.objectId].join(","));
  }
  return `${lines.join("\n")}\n`;
}

export async function listAudit(db: RequestDb, context: RequestContext, limit = 100): Promise<AuditRow[]> {
  if (!readers.has(context.role)) throw new AccessDeniedError();
  const size = Math.min(Math.max(limit, 1), 500);
  const rows = await db.$queryRaw<
    Array<{ id: string; at: Date; actor_type: string; action: string; object_type: string; object_id: string }>
  >`
    SELECT id::text, at, actor_type, action, object_type, object_id::text
    FROM audit_event
    ORDER BY at DESC
    LIMIT ${size}
  `;
  return rows.map((row) => ({
    id: row.id,
    at: row.at.toISOString(),
    actorType: row.actor_type,
    action: row.action,
    objectType: row.object_type,
    objectId: row.object_id,
  }));
}
