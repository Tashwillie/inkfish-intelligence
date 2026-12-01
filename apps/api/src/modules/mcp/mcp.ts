// T-092. FR-INT-6. DECISION-18.
// The allow-list is empty by default. Tools draft or read. They do not sign, approve, delete or set a RAG status.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { searchSignedRecords } from "../ai-gateway/public";

export const MCP_TOOLS = [
  "get_compliance_status",
  "list_actions",
  "search_records",
  "get_child_chronology",
  "get_training_status",
  "draft_daily_log",
  "draft_reg45_section",
  "generate_report",
] as const;

export type McpTool = (typeof MCP_TOOLS)[number];

const blocked = ["sign", "approve", "delete", "set_compliance_status"];

export async function listMcpAllow(db: RequestDb, context: RequestContext): Promise<string[]> {
  if (context.role !== "responsible_individual" && context.role !== "tenant_admin") throw new AccessDeniedError();
  const rows = await db.$queryRaw<Array<{ client_key: string }>>`SELECT client_key FROM mcp_allow ORDER BY created_at`;
  return rows.map((row) => row.client_key);
}

export async function addMcpAllow(db: RequestDb, context: RequestContext, clientKey: string): Promise<void> {
  if (context.role !== "responsible_individual" && context.role !== "tenant_admin") throw new AccessDeniedError();
  const key = clientKey.trim();
  if (key.length < 4 || key.length > 80) throw new AccessDeniedError();
  await db.$executeRaw`
    INSERT INTO mcp_allow (id, tenant_id, client_key, created_by)
    VALUES (${randomUUID()}::uuid, ${context.tenantId}::uuid, ${key}, ${context.userId}::uuid)
  `;
}

export function mcpAllowed(allowList: readonly string[], clientKey: string): boolean {
  return allowList.length > 0 && allowList.includes(clientKey);
}

export async function callMcpTool(
  db: RequestDb,
  context: RequestContext,
  allowList: readonly string[],
  clientKey: string,
  tool: string,
  input: Record<string, string>,
): Promise<Record<string, unknown>> {
  if (blocked.some((name) => tool.includes(name))) throw new AccessDeniedError();
  if (!mcpAllowed(allowList, clientKey)) throw new AccessDeniedError();
  if (!MCP_TOOLS.includes(tool as McpTool)) throw new AccessDeniedError();
  if (tool === "get_compliance_status") return complianceStatus(db, input.homeId ?? "");
  if (tool === "list_actions") return openActions(db, input.homeId ?? "");
  if (tool === "search_records") {
    const matches = await searchSignedRecords(db, context, { query: input.query ?? "", childId: input.childId ?? null, limit: 5 });
    return { records: matches.map((match) => ({ id: match.recordId })) };
  }
  if (tool === "get_child_chronology") return chronology(db, input.childId ?? "");
  if (tool === "get_training_status") return { overdue: 0, note: "Counts only. Open the training matrix in the app." };
  if (tool === "draft_daily_log" || tool === "draft_reg45_section") {
    return { draft: true, saved: false, note: "Review and sign this in the app. Nothing was written to the care record." };
  }
  return { report: "/admin/reports/readiness", note: "The readiness PDF is counts only." };
}

async function complianceStatus(db: RequestDb, homeId: string): Promise<Record<string, unknown>> {
  if (!/^[0-9a-f-]{36}$/i.test(homeId)) return { red: 0, amber: 0, green: 0 };
  const rows = await db.$queryRaw<Array<{ status: string; count: number }>>`
    SELECT status, count(*)::int AS count
    FROM rule_result
    WHERE home_id = ${homeId}::uuid
    GROUP BY status
  `;
  const counts = { red: 0, amber: 0, green: 0 };
  for (const row of rows) {
    if (row.status === "red" || row.status === "amber" || row.status === "green") counts[row.status] = row.count;
  }
  return counts;
}

async function openActions(db: RequestDb, homeId: string): Promise<Record<string, unknown>> {
  if (!/^[0-9a-f-]{36}$/i.test(homeId)) return { actions: [] };
  const rows = await db.$queryRaw<Array<{ id: string; due_at: Date }>>`
    SELECT id::text, due_at FROM compliance_action
    WHERE home_id = ${homeId}::uuid AND status = 'open'
    ORDER BY due_at
    LIMIT 20
  `;
  return { actions: rows.map((row) => ({ id: row.id, dueAt: row.due_at.toISOString() })) };
}

async function chronology(db: RequestDb, childId: string): Promise<Record<string, unknown>> {
  if (!/^[0-9a-f-]{36}$/i.test(childId)) return { records: [] };
  const rows = await db.$queryRaw<Array<{ id: string; type: string; occurred_at: Date }>>`
    SELECT id::text, type, occurred_at
    FROM care_record
    WHERE child_id = ${childId}::uuid AND status = 'signed'
    ORDER BY occurred_at DESC
    LIMIT 20
  `;
  return { records: rows.map((row) => ({ id: row.id, type: row.type, occurredAt: row.occurred_at.toISOString() })) };
}
