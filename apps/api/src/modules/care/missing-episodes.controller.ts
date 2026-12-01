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
  addMissingUpdate,
  completeProtocolStep,
  getMissingEpisode,
  listMissingEpisodes,
  markChildReturned,
  signMissingEpisode,
  startMissingEpisode,
  updatePolicePack,
  type MissingFilter,
  type SaveMissingInput,
} from "./missing-episodes";
import { RecordBodyValidationError } from "./validate-body";

@Controller("missing")
@UseGuards(SessionGuard)
export class MissingEpisodesController {
  @Get()
  async list(
    @Req() request: AuditRequest,
    @Query("tab") tab?: string,
    @Query("homeId") homeId?: string,
  ) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const list = await listMissingEpisodes(db, actor, parseFilter(tab, homeId));
      await writeAudit(db, actor, "read", "care_record", actor.tenantId, list.episodes[0]?.homeId ?? null);
      return list;
    });
  }

  @Get(":recordId")
  async one(@Req() request: AuditRequest, @Param("recordId") recordId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await getMissingEpisode(db, actor, recordId);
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
    const input = parseStartBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await startMissingEpisode(db, actor, input);
        await writeAudit(db, actor, "write", "care_record", created.id, created.homeId);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/steps")
  async step(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const stepId = typeof body === "object" && body && "stepId" in body ? String((body as { stepId: unknown }).stepId) : "";
    const note =
      typeof body === "object" && body && typeof (body as { note?: unknown }).note === "string"
        ? (body as { note: string }).note
        : undefined;
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await completeProtocolStep(db, actor, recordId, stepId, note);
        await writeAudit(db, actor, "write", "care_record", detail.id, detail.homeId);
        return detail;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/updates")
  async update(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const text =
      typeof body === "object" && body && typeof (body as { text?: unknown }).text === "string"
        ? (body as { text: string }).text
        : "";
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await addMissingUpdate(db, actor, recordId, text);
        await writeAudit(db, actor, "write", "care_record", detail.id, detail.homeId);
        return detail;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/return")
  async markReturn(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await markChildReturned(db, actor, recordId, {
          ...(typeof record.returnedAt === "string" ? { returnedAt: record.returnedAt } : {}),
          ...(typeof record.note === "string" ? { note: record.note } : {}),
        });
        await writeAudit(db, actor, "write", "care_record", detail.id, detail.homeId);
        return detail;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Put(":recordId/police-pack")
  async policePack(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await updatePolicePack(db, actor, recordId, {
          ...(typeof record.description === "string" ? { description: record.description } : {}),
          ...(typeof record.lastSeenWearing === "string" ? { lastSeenWearing: record.lastSeenWearing } : {}),
          ...(typeof record.likelyPlaces === "string" ? { likelyPlaces: record.likelyPlaces } : {}),
          ...(typeof record.phone === "string" ? { phone: record.phone } : {}),
          ...(typeof record.riskFactors === "string" ? { riskFactors: record.riskFactors } : {}),
        });
        await writeAudit(db, actor, "write", "care_record", detail.id, detail.homeId);
        return detail;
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
        const signed = await signMissingEpisode(db, actor, recordId);
        await writeAudit(db, actor, "write", "care_record", signed.id, signed.homeId);
        return signed;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseFilter(tab?: string, homeId?: string): MissingFilter {
  const filter: MissingFilter = {};
  if (tab === "open" || tab === "closed" || tab === "all") filter.tab = tab;
  if (homeId) filter.homeId = homeId;
  return filter;
}

function parseStartBody(body: unknown): SaveMissingInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new BadRequestException("Send a missing episode body.");
  }
  const record = body as Record<string, unknown>;
  const childId = typeof record.childId === "string" ? record.childId : "";
  const occurredAt = typeof record.occurredAt === "string" ? record.occurredAt : "";
  const whatHappened = typeof record.whatHappened === "string" ? record.whatHappened : "";
  if (!childId || !occurredAt || !whatHappened.trim()) {
    throw new BadRequestException("Choose a young person, time, and write what happened.");
  }
  const input: SaveMissingInput = { childId, occurredAt, whatHappened };
  if (typeof record.reportedAt === "string") input.reportedAt = record.reportedAt;
  if (record.riskLevel === "low" || record.riskLevel === "medium" || record.riskLevel === "high") {
    input.riskLevel = record.riskLevel;
  }
  if (typeof record.description === "string") input.description = record.description;
  if (typeof record.lastSeenWearing === "string") input.lastSeenWearing = record.lastSeenWearing;
  if (typeof record.likelyPlaces === "string") input.likelyPlaces = record.likelyPlaces;
  if (typeof record.phone === "string") input.phone = record.phone;
  if (typeof record.riskFactors === "string") input.riskFactors = record.riskFactors;
  if (typeof record.agenciesNotified === "string") input.agenciesNotified = record.agenciesNotified;
  if (typeof record.notes === "string") input.notes = record.notes;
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
