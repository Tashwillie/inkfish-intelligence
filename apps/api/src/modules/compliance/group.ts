// T-067. FR-CMP-2 / FR-WF-1. Cross-home readiness from the latest rule results.

import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export interface GroupHome {
  id: string;
  name: string;
  children: number;
  onShift: number;
  red: number;
  amber: number;
  green: number;
  openActions: number;
}

export async function listGroupHomes(db: RequestDb, context: RequestContext): Promise<GroupHome[]> {
  if (context.role !== "responsible_individual") throw new AccessDeniedError();
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      name: string;
      children: number;
      on_shift: number;
      red: number;
      amber: number;
      green: number;
      open_actions: number;
    }>
  >`
    SELECT
      h.id::text,
      h.name,
      COALESCE(children.count, 0)::int AS children,
      COALESCE(shifts.count, 0)::int AS on_shift,
      COALESCE(rag.red, 0)::int AS red,
      COALESCE(rag.amber, 0)::int AS amber,
      COALESCE(rag.green, 0)::int AS green,
      COALESCE(actions.count, 0)::int AS open_actions
    FROM home AS h
    LEFT JOIN LATERAL (
      SELECT count(*)::int AS count FROM child AS c WHERE c.home_id = h.id AND c.left_at IS NULL
    ) AS children ON true
    LEFT JOIN LATERAL (
      SELECT count(DISTINCT staff_id)::int AS count
      FROM staff_shift
      WHERE home_id = h.id AND starts_at <= now() AND ends_at >= now()
    ) AS shifts ON true
    LEFT JOIN LATERAL (
      SELECT
        count(*) FILTER (WHERE status = 'red')::int AS red,
        count(*) FILTER (WHERE status = 'amber')::int AS amber,
        count(*) FILTER (WHERE status = 'green')::int AS green
      FROM (
        SELECT DISTINCT ON (rule_code, scope_type, scope_id) status
        FROM rule_result
        WHERE home_id = h.id
        ORDER BY rule_code, scope_type, scope_id, created_at DESC
      ) AS latest
    ) AS rag ON true
    LEFT JOIN LATERAL (
      SELECT count(*)::int AS count FROM compliance_action WHERE home_id = h.id AND status = 'open'
    ) AS actions ON true
    ORDER BY h.name, h.id
  `;
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    children: row.children,
    onShift: row.on_shift,
    red: row.red,
    amber: row.amber,
    green: row.green,
    openActions: row.open_actions,
  }));
}
