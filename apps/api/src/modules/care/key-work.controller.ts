import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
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
import {
  getKeyWorkNote,
  listKeyWorkNotes,
  saveKeyWorkDraft,
  signKeyWorkNote,
  submitKeyWorkNote,
  type CareNotesFilter,
  type SaveCareNoteInput,
} from "./care-notes";
import { RecordBodyValidationError } from "./validate-body";

@Controller("key-work")
@UseGuards(SessionGuard)
export class KeyWorkController {
  @Get()
  async list(@Req() request: AuditRequest, @Query("tab") tab?: string, @Query("homeId") homeId?: string) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const list = await listKeyWorkNotes(db, actor, parseFilter(tab, homeId));
      await writeAudit(db, actor, "read", "care_record", actor.tenantId, list.records[0]?.homeId ?? null);
      return list;
    });
  }

  @Get(":recordId")
  async one(@Req() request: AuditRequest, @Param("recordId") recordId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await getKeyWorkNote(db, actor, recordId);
        await writeAudit(db, actor, "read", "care_record", detail.id, detail.homeId);
        return detail;
      });
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }

  @Post()
  async create(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = parseSaveBody(body, "key_work");
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await saveKeyWorkDraft(db, actor, input);
        await writeAudit(db, actor, "write", "care_record", created.id, created.homeId);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Put(":recordId")
  async update(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = parseSaveBody(body, "key_work");
    try {
      return await withRequestContext(actor, async (db) => {
        const updated = await saveKeyWorkDraft(db, actor, input, recordId);
        await writeAudit(db, actor, "write", "care_record", updated.id, updated.homeId);
        return updated;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/submit")
  async submit(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const patch = typeof body === "object" && body !== null ? parsePartial(body) : undefined;
    try {
      return await withRequestContext(actor, async (db) => {
        const submitted = await submitKeyWorkNote(db, actor, recordId, patch);
        await writeAudit(db, actor, "write", "care_record", submitted.id, submitted.homeId);
        return submitted;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/sign")
  async sign(@Req() request: AuditRequest, @Param("recordId") recordId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const signed = await signKeyWorkNote(db, actor, recordId);
        await writeAudit(db, actor, "write", "care_record", signed.id, signed.homeId);
        return signed;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseFilter(tab?: string, homeId?: string): CareNotesFilter {
  const filter: CareNotesFilter = {};
  if (tab) filter.tab = tab;
  if (homeId) filter.homeId = homeId;
  return filter;
}

function parseSaveBody(
  body: unknown,
  fallbackType: "key_work" | "family_time" | "voice_of_child",
): SaveCareNoteInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new BadRequestException("Send a key work, family time or voice body.");
  }
  const record = body as Record<string, unknown>;
  const type =
    record.type === "key_work" || record.type === "family_time" || record.type === "voice_of_child"
      ? record.type
      : fallbackType;
  const childId = typeof record.childId === "string" ? record.childId : "";
  const occurredAt = typeof record.occurredAt === "string" ? record.occurredAt : "";
  if (!childId || !occurredAt) {
    throw new BadRequestException("Choose a young person and date.");
  }
  return {
    type,
    childId,
    occurredAt,
    ...optionalFields(record),
  };
}

function parsePartial(body: unknown): Partial<SaveCareNoteInput> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return {};
  const record = body as Record<string, unknown>;
  const partial: Partial<SaveCareNoteInput> = optionalFields(record);
  if (typeof record.childId === "string") partial.childId = record.childId;
  if (typeof record.occurredAt === "string") partial.occurredAt = record.occurredAt;
  if (
    record.type === "key_work" ||
    record.type === "family_time" ||
    record.type === "voice_of_child"
  ) {
    partial.type = record.type;
  }
  return partial;
}

function optionalFields(record: Record<string, unknown>): Partial<SaveCareNoteInput> {
  const fields: Partial<SaveCareNoteInput> = {};
  if (typeof record.whatHappened === "string") fields.whatHappened = record.whatHappened;
  if (typeof record.childWords === "string") fields.childWords = record.childWords;
  if (typeof record.goals === "string") fields.goals = record.goals;
  if (typeof record.whoWith === "string") fields.whoWith = record.whoWith;
  if (typeof record.location === "string") fields.location = record.location;
  if (typeof record.context === "string") fields.context = record.context;
  if (typeof record.notes === "string") fields.notes = record.notes;
  return fields;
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

function mapWriteError(error: unknown): never {
  if (error instanceof RecordBodyValidationError) throw new BadRequestException(error.message);
  if (error instanceof AccessDeniedError) throw new NotFoundException();
  if (
    error instanceof BadRequestException ||
    error instanceof NotFoundException ||
    error instanceof ForbiddenException
  ) {
    throw error;
  }
  throw error;
}

async function writeAudit(
  db: RequestDb,
  actor: RequestContext,
  action: "read" | "write",
  objectType: string,
  objectId: string,
  homeId: string | null,
) {
  await recordAudit(db, actor, {
    actorType: "user",
    action,
    objectType,
    objectId,
    homeId,
    authorityId: null,
    clientId: null,
    ip: null,
    requestId: null,
  });
}
