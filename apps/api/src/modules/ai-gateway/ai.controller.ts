import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { recordAudit, type AuditRequest } from "../audit/public";
import {
  AccessDeniedError,
  SessionGuard,
  withRequestContext,
  type RequestContext,
  type RequestDb,
} from "../tenancy/public";
import { citedAnswer } from "./ask";
import { createDraft, decideDraft, DraftValidationError, listDrafts } from "./drafts";
import { createReg45Draft } from "./reg45";
import { searchSignedRecords } from "./retrieval";
import { createSummaryDraft, type SummaryKind } from "./summaries";

@Controller("ai/drafts")
@UseGuards(SessionGuard)
export class AiDraftsController {
  // T-073. FR-AI-3 / FR-AI-5.
  @Get()
  async list(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const drafts = await listDrafts(db, actor);
      await writeAudit(db, actor, "read", "ai_output", actor.tenantId);
      return { drafts };
    });
  }

  @Post("reg45")
  async reg45(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Choose a home.");
    const homeId = (body as Record<string, unknown>).homeId;
    if (typeof homeId !== "string") throw new BadRequestException("Choose a home.");
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await createReg45Draft(db, actor, homeId);
        await writeAudit(db, actor, "write", "ai_output", saved.id);
        return saved;
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Post("ask")
  async ask(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Ask a question.");
    const record = body as Record<string, unknown>;
    const question = typeof record.question === "string" ? record.question.trim() : "";
    if (!question || question.length > 500) throw new BadRequestException("Ask a shorter question.");
    const childId = typeof record.childId === "string" ? record.childId : null;
    try {
      return await withRequestContext(actor, async (db) => {
        const matches = await searchSignedRecords(db, actor, { query: question, childId, limit: 5 });
        const answer = citedAnswer(matches.map((match) => match.recordId));
        await writeAudit(db, actor, "read", "record_embedding", actor.tenantId);
        return answer;
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Post("summaries")
  async summarise(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a summary request.");
    const record = body as Record<string, unknown>;
    const kind = record.kind === "shift" || record.kind === "daily" || record.kind === "weekly" ? record.kind : null;
    if (!kind || typeof record.homeId !== "string") throw new BadRequestException("Choose a home and a period.");
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await createSummaryDraft(db, actor, { homeId: record.homeId as string, kind: kind as SummaryKind });
        await writeAudit(db, actor, "write", "ai_output", saved.id);
        return saved;
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Post()
  async create(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a draft.");
    const record = body as Record<string, unknown>;
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await createDraft(db, actor, {
          homeId: typeof record.homeId === "string" ? record.homeId : "",
          outputType: typeof record.outputType === "string" ? record.outputType : "note",
          promptVersion: typeof record.promptVersion === "string" ? record.promptVersion : "system-v1",
          modelId: typeof record.modelId === "string" ? record.modelId : "stub",
          outputText: typeof record.outputText === "string" ? record.outputText : "",
          citedRecordIds: stringList(record.citedRecordIds),
          inputRefs: stringList(record.inputRefs),
        });
        await writeAudit(db, actor, "write", "ai_output", saved.id);
        return saved;
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Post(":id/decision")
  async decide(@Req() request: AuditRequest, @Param("id") id: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a decision.");
    const record = body as Record<string, unknown>;
    const decision = record.decision === "approved" || record.decision === "rejected" ? record.decision : null;
    if (!decision) throw new BadRequestException("Approve or reject the draft.");
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await decideDraft(db, actor, {
          id,
          decision,
          editedText: typeof record.editedText === "string" ? record.editedText : null,
        });
        await writeAudit(db, actor, "write", "ai_output", saved.id);
        return saved;
      });
    } catch (error) {
      throw mapError(error);
    }
  }
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function requiredActor(request: AuditRequest): RequestContext {
  const actor = request.auditContext;
  if (!actor) throw new ForbiddenException();
  return actor;
}

async function withActor<T>(actor: RequestContext, load: (db: RequestDb) => Promise<T>): Promise<T> {
  try {
    return await withRequestContext(actor, load);
  } catch (error) {
    if (error instanceof AccessDeniedError) throw new ForbiddenException();
    throw error;
  }
}

function mapError(error: unknown): never {
  if (error instanceof DraftValidationError) throw new BadRequestException(error.message);
  if (error instanceof AccessDeniedError) throw new NotFoundException();
  throw error;
}

async function writeAudit(
  db: RequestDb,
  actor: RequestContext,
  action: "read" | "write",
  objectType: string,
  objectId: string,
) {
  await recordAudit(db, actor, {
    actorType: "user",
    action,
    objectType,
    objectId,
    homeId: null,
    authorityId: null,
    clientId: null,
    ip: null,
    requestId: null,
  });
}
