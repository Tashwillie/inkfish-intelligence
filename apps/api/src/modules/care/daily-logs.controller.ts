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
  getDailyLog,
  listDailyLogs,
  qualityStandardOptions,
  saveDailyLogDraft,
  signDailyLog,
  submitDailyLog,
  type DailyLogsFilter,
  type SaveDailyLogInput,
} from "./daily-logs";
import { RecordBodyValidationError } from "./validate-body";

@Controller("logs")
@UseGuards(SessionGuard)
export class DailyLogsController {
  @Get("standards")
  standards() {
    return { standards: qualityStandardOptions() };
  }

  @Get()
  async list(
    @Req() request: AuditRequest,
    @Query("status") status?: string,
    @Query("homeId") homeId?: string,
    @Query("mine") mine?: string,
    @Query("date") date?: string,
  ) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const list = await listDailyLogs(db, actor, parseFilter(status, homeId, mine, date));
      await writeRead(db, actor, "care_record", actor.tenantId, firstHome(list.logs, actor));
      return list;
    });
  }

  @Get(":recordId")
  async one(@Req() request: AuditRequest, @Param("recordId") recordId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await getDailyLog(db, actor, recordId);
        await writeRead(db, actor, "care_record", detail.id, detail.homeId);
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
        const created = await saveDailyLogDraft(db, actor, input);
        await writeWrite(db, actor, created.id, created.homeId);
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
        const updated = await saveDailyLogDraft(db, actor, input, recordId);
        await writeWrite(db, actor, updated.id, updated.homeId);
        return updated;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/submit")
  async submit(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = body && typeof body === "object" ? parseOptionalSaveBody(body) : undefined;
    try {
      return await withRequestContext(actor, async (db) => {
        const submitted = await submitDailyLog(db, actor, recordId, input);
        await writeWrite(db, actor, submitted.id, submitted.homeId);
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
        const signed = await signDailyLog(db, actor, recordId);
        await writeWrite(db, actor, signed.id, signed.homeId);
        return signed;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseFilter(
  status?: string,
  homeId?: string,
  mine?: string,
  date?: string,
): DailyLogsFilter {
  const filter: DailyLogsFilter = {};
  if (status === "all" || status === "draft" || status === "submitted" || status === "signed" || status === "awaiting") {
    filter.status = status;
  }
  if (homeId) filter.homeId = homeId;
  if (mine === "1" || mine === "true") filter.mine = true;
  if (date) filter.date = date;
  return filter;
}

function parseSaveBody(body: unknown): SaveDailyLogInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new BadRequestException("Send a daily log body.");
  }
  const record = body as Record<string, unknown>;
  const childId = typeof record.childId === "string" ? record.childId : "";
  const occurredAt = typeof record.occurredAt === "string" ? record.occurredAt : "";
  const whatHappened = typeof record.whatHappened === "string" ? record.whatHappened : "";
  const standards = Array.isArray(record.standards)
    ? record.standards.filter((value): value is string => typeof value === "string")
    : [];
  if (!childId || !occurredAt || !whatHappened.trim()) {
    throw new BadRequestException("Choose a young person, date and time, and write what happened.");
  }
  const input: SaveDailyLogInput = {
    childId,
    occurredAt,
    whatHappened,
    standards,
  };
  if (typeof record.childWords === "string") input.childWords = record.childWords;
  if (typeof record.staffPresent === "string") input.staffPresent = record.staffPresent;
  if (typeof record.notes === "string") input.notes = record.notes;
  return input;
}

function parseOptionalSaveBody(body: unknown): Partial<SaveDailyLogInput> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return {};
  const record = body as Record<string, unknown>;
  const input: Partial<SaveDailyLogInput> = {};
  if (typeof record.childId === "string") input.childId = record.childId;
  if (typeof record.occurredAt === "string") input.occurredAt = record.occurredAt;
  if (typeof record.whatHappened === "string") input.whatHappened = record.whatHappened;
  if (typeof record.childWords === "string") input.childWords = record.childWords;
  if (typeof record.staffPresent === "string") input.staffPresent = record.staffPresent;
  if (typeof record.notes === "string") input.notes = record.notes;
  if (Array.isArray(record.standards)) {
    input.standards = record.standards.filter((value): value is string => typeof value === "string");
  }
  return input;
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
  if (error instanceof BadRequestException || error instanceof NotFoundException || error instanceof ForbiddenException) {
    throw error;
  }
  throw error;
}

function firstHome(
  logs: readonly { homeId: string }[],
  actor: RequestContext,
): string | null {
  if (logs[0]) return logs[0].homeId;
  return actor.homeIds[0] ?? null;
}

async function writeRead(
  db: RequestDb,
  actor: RequestContext,
  objectType: string,
  objectId: string,
  homeId: string | null,
) {
  await recordAudit(db, actor, {
    actorType: "user",
    action: "read",
    objectType,
    objectId,
    homeId,
    authorityId: null,
    clientId: null,
    ip: null,
    requestId: null,
  });
}

async function writeWrite(db: RequestDb, actor: RequestContext, objectId: string, homeId: string) {
  await recordAudit(db, actor, {
    actorType: "user",
    action: "write",
    objectType: "care_record",
    objectId,
    homeId,
    authorityId: null,
    clientId: null,
    ip: null,
    requestId: null,
  });
}
