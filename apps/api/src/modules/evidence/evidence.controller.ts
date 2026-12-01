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
import {
  approveEvidencePack,
  createEvidencePack,
  getEvidencePack,
  listEvidencePacks,
  PackValidationError,
  shareEvidencePack,
} from "./packs";

@Controller("evidence-packs")
@UseGuards(SessionGuard)
export class EvidencePacksController {
  @Get()
  async list(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const packs = await listEvidencePacks(db, actor);
      await writeAudit(db, actor, "read", "evidence_pack", actor.tenantId);
      return { packs };
    });
  }

  @Get(":id")
  async one(@Req() request: AuditRequest, @Param("id") id: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const pack = await getEvidencePack(db, actor, id);
        await writeAudit(db, actor, "read", "evidence_pack", pack.id);
        return pack;
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Post()
  async create(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a pack.");
    const record = body as Record<string, unknown>;
    try {
      return await withRequestContext(actor, async (db) => {
        const pack = await createEvidencePack(db, actor, {
          childId: typeof record.childId === "string" ? record.childId : "",
          periodStart: typeof record.periodStart === "string" ? record.periodStart : "",
          periodEnd: typeof record.periodEnd === "string" ? record.periodEnd : "",
          recordIds: stringList(record.recordIds),
        });
        await writeAudit(db, actor, "write", "evidence_pack", pack.id);
        return pack;
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Post(":id/approve")
  async approve(@Req() request: AuditRequest, @Param("id") id: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const pack = await approveEvidencePack(db, actor, id);
        await writeAudit(db, actor, "write", "evidence_pack", pack.id);
        return pack;
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Post(":id/share")
  async share(@Req() request: AuditRequest, @Param("id") id: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Choose an authority.");
    const authorityId = (body as Record<string, unknown>).authorityId;
    if (typeof authorityId !== "string") throw new BadRequestException("Choose an authority.");
    try {
      return await withRequestContext(actor, async (db) => {
        const pack = await shareEvidencePack(db, actor, id, authorityId);
        await writeAudit(db, actor, "write", "evidence_pack", pack.id);
        return pack;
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
  if (error instanceof PackValidationError) throw new BadRequestException(error.message);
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
