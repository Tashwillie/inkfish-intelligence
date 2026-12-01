// T-075. FR-AI-1. Summaries are drafts. Each sentence cites a signed record. No names are copied.

import type { RequestContext, RequestDb } from "../tenancy/public";
import { createDraft, type AiDraft } from "./drafts";

export type SummaryKind = "shift" | "daily" | "weekly";

export function summaryText(records: readonly { id: string; type: string }[]): {
  text: string;
  citedRecordIds: string[];
} {
  if (records.length === 0) return { text: "Not recorded.", citedRecordIds: [] };
  const citedRecordIds = records.map((record) => record.id);
  const text = records
    .map((record) => `A signed ${record.type.replaceAll("_", " ")} is on file [rec:${record.id}].`)
    .join(" ");
  return { text, citedRecordIds };
}

export async function createSummaryDraft(
  db: RequestDb,
  context: RequestContext,
  input: { homeId: string; kind: SummaryKind },
): Promise<AiDraft> {
  const hours = input.kind === "shift" ? 12 : input.kind === "daily" ? 24 : 24 * 7;
  const rows = await db.$queryRaw<Array<{ id: string; type: string }>>`
    SELECT id::text, type
    FROM care_record
    WHERE home_id = ${input.homeId}::uuid
      AND status = 'signed'
      AND signed_at >= now() - (${hours}::int * interval '1 hour')
    ORDER BY signed_at DESC, id
    LIMIT 20
  `;
  const summary = summaryText(rows);
  return createDraft(db, context, {
    homeId: input.homeId,
    outputType: `${input.kind}_summary`,
    promptVersion: "system-v1",
    modelId: "stub",
    outputText: summary.text,
    citedRecordIds: summary.citedRecordIds,
    inputRefs: summary.citedRecordIds,
  });
}
