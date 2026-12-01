// T-065. FR-CMP-3. Open and closed actions created by the compliance runner.

import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export interface ActionBoardItem {
  id: string;
  status: "open" | "closed";
  dueOn: string;
  source: string;
  homeId: string;
  ruleCode: string | null;
  regulationReference: string | null;
  explanation: string | null;
}

const readerRoles = new Set(["registered_manager", "responsible_individual"]);

export async function listActions(db: RequestDb, context: RequestContext): Promise<ActionBoardItem[]> {
  if (!readerRoles.has(context.role)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      status: "open" | "closed";
      due_at: Date;
      source: string;
      home_id: string;
      rule_code: string | null;
      regulation_reference: string | null;
      explanation: string | null;
    }>
  >`
    SELECT
      a.id::text,
      a.status,
      a.due_at,
      a.source,
      a.home_id::text,
      r.rule_code,
      r.regulation_reference,
      r.explanation
    FROM compliance_action AS a
    LEFT JOIN rule_result AS r ON r.id = a.source_id
    ORDER BY CASE a.status WHEN 'open' THEN 0 ELSE 1 END, a.due_at, a.id
  `;
  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    dueOn: row.due_at.toISOString().slice(0, 10),
    source: row.source,
    homeId: row.home_id,
    ruleCode: row.rule_code,
    regulationReference: row.regulation_reference,
    explanation: row.explanation,
  }));
}
