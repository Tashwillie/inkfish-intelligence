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
  acknowledgeSafeguardingFlag,
  getSafeguarding,
  listSafeguarding,
  raiseSafeguardingFlags,
  saveSafeguardingDraft,
  signSafeguarding,
  submitSafeguarding,
  type SaveSafeguardingInput,
} from "./safeguarding";
import { RecordBodyValidationError } from "./validate-body";

@Controller("safeguarding")
@UseGuards(SessionGuard)
export class SafeguardingController {
  @Get()
  async list(@Req() request: AuditRequest, @Query("tab") tab?: string, @Query("homeId") homeId?: string) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const list = await listSafeguarding(db, actor, {
        ...(tab ? { tab } : {}),
        ...(homeId ? { homeId } : {}),
      });
      await writeAudit(db, actor, "read", "care_record", actor.tenantId, list.records[0]?.homeId ?? null);
      return list;
    });
  }

  @Get(":recordId")
  async one(@Req() request: AuditRequest, @Param("recordId") recordId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await getSafeguarding(db, actor, recordId);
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
    const input = parseSaveBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await saveSafeguardingDraft(db, actor, input);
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
    const input = parseSaveBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const updated = await saveSafeguardingDraft(db, actor, input, recordId);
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
        const submitted = await submitSafeguarding(db, actor, recordId, patch);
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
        const signed = await signSafeguarding(db, actor, recordId);
        await writeAudit(db, actor, "write", "care_record", signed.id, signed.homeId);
        return signed;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/flags")
  async flags(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
    const namedPersonIds = Array.isArray(record.namedPersonIds)
      ? record.namedPersonIds.filter((id): id is string => typeof id === "string")
      : [];
    const notes = typeof record.notes === "string" ? record.notes : undefined;
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await raiseSafeguardingFlags(db, actor, recordId, namedPersonIds, notes);
        await writeAudit(db, actor, "write", "care_record", detail.id, detail.homeId);
        return detail;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/flags/:flagId/acknowledge")
  async acknowledge(
    @Req() request: AuditRequest,
    @Param("recordId") recordId: string,
    @Param("flagId") flagId: string,
  ) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await acknowledgeSafeguardingFlag(db, actor, recordId, flagId);
        await writeAudit(db, actor, "write", "care_record", detail.id, detail.homeId);
        return detail;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseSaveBody(body: unknown): SaveSafeguardingInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new BadRequestException("Send a safeguarding or complaint body.");
  }
  const record = body as Record<string, unknown>;
  const type =
    record.type === "complaint" || record.type === "safeguarding_concern"
      ? record.type
      : "safeguarding_concern";
  const childId = typeof record.childId === "string" ? record.childId : "";
  const occurredAt = typeof record.occurredAt === "string" ? record.occurredAt : "";
  const whatHappened = typeof record.whatHappened === "string" ? record.whatHappened : "";
  if (!childId || !occurredAt || !whatHappened.trim()) {
    throw new BadRequestException("Choose a young person, date, and write what happened.");
  }
  return {
    type,
    childId,
    occurredAt,
    whatHappened,
    ...optionalFields(record),
  };
}

function parsePartial(body: unknown): Partial<SaveSafeguardingInput> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return {};
  const record = body as Record<string, unknown>;
  const partial: Partial<SaveSafeguardingInput> = optionalFields(record);
  if (typeof record.childId === "string") partial.childId = record.childId;
  if (typeof record.occurredAt === "string") partial.occurredAt = record.occurredAt;
  if (typeof record.whatHappened === "string") partial.whatHappened = record.whatHappened;
  if (record.type === "complaint" || record.type === "safeguarding_concern") partial.type = record.type;
  return partial;
}

function optionalFields(record: Record<string, unknown>): Partial<SaveSafeguardingInput> {
  const fields: Partial<SaveSafeguardingInput> = {};
  if (
    record.category === "concern" ||
    record.category === "allegation" ||
    record.category === "exploitation" ||
    record.category === "online" ||
    record.category === "other"
  ) {
    fields.category = record.category;
  }
  if (typeof record.about === "string") fields.about = record.about;
  if (typeof record.referredTo === "string") fields.referredTo = record.referredTo;
  if (typeof record.owner === "string") fields.owner = record.owner;
  if (
    record.progress === "open" ||
    record.progress === "investigation" ||
    record.progress === "strategy" ||
    record.progress === "closed"
  ) {
    fields.progress = record.progress;
  }
  if (typeof record.complainant === "string") fields.complainant = record.complainant;
  if (record.stage === "received" || record.stage === "investigating" || record.stage === "resolved") {
    fields.stage = record.stage;
  }
  if (record.kind === "complaint" || record.kind === "compliment") fields.kind = record.kind;
  if (typeof record.dueAt === "string") fields.dueAt = record.dueAt;
  if (typeof record.notes === "string") fields.notes = record.notes;
  if (Array.isArray(record.namedPersonIds)) {
    fields.namedPersonIds = record.namedPersonIds.filter((id): id is string => typeof id === "string");
  }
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
