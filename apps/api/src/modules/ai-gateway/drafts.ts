// T-073. FR-AI-3 / FR-AI-5. Drafts only. A named person approves, edits or rejects.

import { randomUUID } from "node:crypto";
import { AccessDeniedError, readAiEnabled } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export interface AiDraft {
  id: string;
  homeId: string;
  outputType: string;
  promptVersion: string;
  modelId: string;
  outputText: string;
  citedRecordIds: readonly string[];
  status: "draft" | "approved" | "rejected";
  approverId: string | null;
  editDiff: string | null;
}

export interface CreateDraftInput {
  homeId: string;
  outputType: string;
  promptVersion: string;
  modelId: string;
  outputText: string;
  inputRefs?: readonly string[];
  citedRecordIds?: readonly string[];
}

const editors = new Set(["registered_manager", "responsible_individual", "shift_lead"]);
const approvers = new Set(["registered_manager", "responsible_individual"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class DraftValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DraftValidationError";
  }
}

export async function createDraft(
  db: RequestDb,
  context: RequestContext,
  input: CreateDraftInput,
): Promise<AiDraft> {
  if (!editors.has(context.role)) throw new AccessDeniedError();
  const settings = await db.$queryRaw<Array<{ settings: unknown }>>`
    SELECT settings FROM tenant WHERE id = ${context.tenantId}::uuid LIMIT 1
  `;
  if (!readAiEnabled(settings[0]?.settings)) throw new DraftValidationError("Inkfish AI is off for this organisation.");
  if (!uuidPattern.test(input.homeId)) throw new DraftValidationError("Choose a home.");
  const text = input.outputText.trim();
  if (text.length < 1 || text.length > 8000) throw new DraftValidationError("The draft needs text.");
  const id = randomUUID();
  const cited = (input.citedRecordIds ?? []).filter((item) => uuidPattern.test(item));
  const refs = (input.inputRefs ?? cited).filter((item) => uuidPattern.test(item));
  await db.$executeRaw`
    INSERT INTO ai_output (
      id, tenant_id, home_id, output_type, prompt_version, model_id,
      input_refs, output_text, cited_record_ids, status, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${input.homeId.toLowerCase()}::uuid,
      ${input.outputType.slice(0, 80)},
      ${input.promptVersion.slice(0, 40)},
      ${input.modelId.slice(0, 80)},
      ${refs}::uuid[],
      ${text},
      ${cited}::uuid[],
      'draft',
      ${context.userId}::uuid
    )
  `;
  return {
    id,
    homeId: input.homeId.toLowerCase(),
    outputType: input.outputType,
    promptVersion: input.promptVersion,
    modelId: input.modelId,
    outputText: text,
    citedRecordIds: cited,
    status: "draft",
    approverId: null,
    editDiff: null,
  };
}

export async function listDrafts(db: RequestDb, context: RequestContext): Promise<AiDraft[]> {
  if (!approvers.has(context.role)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<DraftSql[]>`
    SELECT
      id::text, home_id::text, output_type, prompt_version, model_id, output_text,
      cited_record_ids, status, approver_id::text, edit_diff
    FROM ai_output
    WHERE status = 'draft'
    ORDER BY created_at DESC, id
  `;
  return rows.map(mapDraft);
}

export async function decideDraft(
  db: RequestDb,
  context: RequestContext,
  input: { id: string; decision: "approved" | "rejected"; editedText?: string | null },
): Promise<AiDraft> {
  if (!approvers.has(context.role)) throw new AccessDeniedError();
  if (!uuidPattern.test(input.id)) throw new AccessDeniedError();
  if (input.decision !== "approved" && input.decision !== "rejected") {
    throw new DraftValidationError("Approve or reject the draft.");
  }
  const existing = await db.$queryRaw<DraftSql[]>`
    SELECT
      id::text, home_id::text, output_type, prompt_version, model_id, output_text,
      cited_record_ids, status, approver_id::text, edit_diff
    FROM ai_output
    WHERE id = ${input.id.toLowerCase()}::uuid AND status = 'draft'
    LIMIT 1
  `;
  const row = existing[0];
  if (!row) throw new AccessDeniedError();
  const edited = input.editedText?.trim() ?? "";
  const changed = edited.length > 0 && edited !== row.output_text;
  const nextText = changed ? edited : row.output_text;
  const diff = changed ? `---\n${row.output_text}\n+++\n${nextText}` : null;
  await db.$executeRaw`
    UPDATE ai_output
    SET
      status = ${input.decision},
      output_text = ${nextText},
      approver_id = ${context.userId}::uuid,
      decided_at = now(),
      edit_diff = ${diff}
    WHERE id = ${row.id}::uuid AND status = 'draft'
  `;
  return {
    ...mapDraft(row),
    outputText: nextText,
    status: input.decision,
    approverId: context.userId,
    editDiff: diff,
  };
}

type DraftSql = {
  id: string;
  home_id: string;
  output_type: string;
  prompt_version: string;
  model_id: string;
  output_text: string;
  cited_record_ids: string[] | null;
  status: "draft" | "approved" | "rejected";
  approver_id: string | null;
  edit_diff: string | null;
};

function mapDraft(row: DraftSql): AiDraft {
  return {
    id: row.id,
    homeId: row.home_id,
    outputType: row.output_type,
    promptVersion: row.prompt_version,
    modelId: row.model_id,
    outputText: row.output_text,
    citedRecordIds: row.cited_record_ids ?? [],
    status: row.status,
    approverId: row.approver_id,
    editDiff: row.edit_diff,
  };
}
