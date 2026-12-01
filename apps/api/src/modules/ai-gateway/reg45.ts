// T-076. FR-AI-1. Reg 45 first draft by Quality Standard. Each evidence sentence cites record ids.

import type { RequestContext, RequestDb } from "../tenancy/public";
import { createDraft, type AiDraft } from "./drafts";

const standards = ["QS1", "QS2", "QS3", "QS4", "QS5", "QS6", "QS7", "QS8", "QS9"] as const;

export function reg45Text(
  rows: readonly { id: string; standardCode: string | null }[],
): { text: string; citedRecordIds: string[] } {
  const byStandard = new Map<string, string[]>();
  for (const code of standards) byStandard.set(code, []);
  for (const row of rows) {
    const code = row.standardCode && byStandard.has(row.standardCode) ? row.standardCode : null;
    if (!code) continue;
    const list = byStandard.get(code);
    if (list && !list.includes(row.id)) list.push(row.id);
  }
  const cited = new Set<string>();
  const lines = standards.map((code) => {
    const ids = byStandard.get(code) ?? [];
    if (ids.length === 0) return `${code}: Not recorded.`;
    for (const id of ids) cited.add(id);
    return `${code} is evidenced by signed records ${ids.map((id) => `[rec:${id}]`).join(" ")}.`;
  });
  return { text: lines.join(" "), citedRecordIds: [...cited] };
}

export async function createReg45Draft(
  db: RequestDb,
  context: RequestContext,
  homeId: string,
): Promise<AiDraft> {
  const rows = await db.$queryRaw<Array<{ id: string; standard_code: string | null }>>`
    SELECT r.id::text, s.standard_code
    FROM care_record AS r
    LEFT JOIN record_standard AS s ON s.record_id = r.id
    WHERE r.home_id = ${homeId}::uuid
      AND r.status = 'signed'
      AND r.signed_at >= now() - interval '6 months'
    ORDER BY r.signed_at DESC, r.id
    LIMIT 100
  `;
  const draft = reg45Text(rows.map((row) => ({ id: row.id, standardCode: row.standard_code })));
  return createDraft(db, context, {
    homeId,
    outputType: "reg45",
    promptVersion: "system-v1",
    modelId: "stub",
    outputText: draft.text,
    citedRecordIds: draft.citedRecordIds,
    inputRefs: draft.citedRecordIds,
  });
}
