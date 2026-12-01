// T-064. FR-CMP-2. Latest result per rule, rolled up to a Quality Standard.
// Every status keeps its rule, regulation reference and source record ids.

import { sccifRules } from "@inkfish/rules";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export type Rag = "red" | "amber" | "green";

export interface ReadinessResult {
  ruleCode: string;
  standardCode: string;
  description: string;
  regulationReference: string;
  regulationVerified: boolean;
  scopeType: "home" | "child";
  scopeId: string;
  homeId: string;
  status: Rag;
  explanation: string;
  evidenceRecordIds: readonly string[];
}

export interface StandardRollup {
  code: string;
  title: string;
  status: Rag | "none";
  red: number;
  amber: number;
  green: number;
}

const readerRoles = new Set(["registered_manager", "responsible_individual", "shift_lead"]);
const standardOrder = ["QS1", "QS2", "QS3", "QS4", "QS5", "QS6", "QS7", "QS8", "QS9"] as const;

const standardTitles: Record<string, string> = {
  QS1: "Quality and purpose of care",
  QS2: "Children's views, wishes and feelings",
  QS3: "Education",
  QS4: "Enjoyment and achievement",
  QS5: "Health and well-being",
  QS6: "Positive relationships",
  QS7: "Protection of children",
  QS8: "Leadership and management",
  QS9: "Care planning",
};

export function rollupStandards(results: readonly ReadinessResult[]): StandardRollup[] {
  return standardOrder.map((code) => {
    const rows = results.filter((item) => item.standardCode === code);
    const red = rows.filter((item) => item.status === "red").length;
    const amber = rows.filter((item) => item.status === "amber").length;
    const green = rows.filter((item) => item.status === "green").length;
    const status: StandardRollup["status"] = red > 0 ? "red" : amber > 0 ? "amber" : green > 0 ? "green" : "none";
    return { code, title: standardTitles[code] ?? code, status, red, amber, green };
  });
}

export async function listLatestResults(db: RequestDb, context: RequestContext): Promise<ReadinessResult[]> {
  assertReader(context);
  const rows = await db.$queryRaw<
    Array<{
      rule_code: string;
      regulation_reference: string;
      scope_type: "home" | "child";
      scope_id: string;
      home_id: string;
      status: Rag;
      explanation: string;
      evidence_record_ids: string[] | null;
    }>
  >`
    SELECT DISTINCT ON (rule_code, scope_type, scope_id)
      rule_code,
      regulation_reference,
      scope_type,
      scope_id::text,
      home_id::text,
      status,
      explanation,
      evidence_record_ids
    FROM rule_result
    ORDER BY rule_code, scope_type, scope_id, created_at DESC
  `;
  return rows.map((row) => {
    const rule = sccifRules.find((item) => item.code === row.rule_code);
    return {
      ruleCode: row.rule_code,
      standardCode: rule?.standardCode ?? "QS8",
      description: rule?.description ?? row.rule_code,
      regulationReference: row.regulation_reference,
      regulationVerified: rule?.regulationVerified ?? false,
      scopeType: row.scope_type,
      scopeId: row.scope_id,
      homeId: row.home_id,
      status: row.status,
      explanation: row.explanation,
      evidenceRecordIds: row.evidence_record_ids ?? [],
    };
  });
}

export async function readinessBoard(db: RequestDb, context: RequestContext) {
  const results = await listLatestResults(db, context);
  return { standards: rollupStandards(results), results };
}

function assertReader(context: RequestContext) {
  if (!readerRoles.has(context.role)) throw new AccessDeniedError();
}
