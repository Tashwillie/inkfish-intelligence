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
  getHandover,
  listHandovers,
  saveHandoverDraft,
  signHandover,
  submitHandover,
  type SaveHandoverInput,
} from "./handover";
import { RecordBodyValidationError } from "./validate-body";
import { getShiftBoard } from "./shift-board";

@Controller()
@UseGuards(SessionGuard)
export class HandoverController {
  @Get("shift")
  async shift(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const board = await getShiftBoard(db, actor);
      await writeAudit(db, actor, "read", "care_record", actor.tenantId, actor.homeIds[0] ?? null);
      return board;
    });
  }

  @Get("handover")
  async list(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const list = await listHandovers(db, actor);
      await writeAudit(db, actor, "read", "care_record", actor.tenantId, list.records[0]?.homeId ?? null);
      return list;
    });
  }

  @Get("handover/:recordId")
  async one(@Req() request: AuditRequest, @Param("recordId") recordId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await getHandover(db, actor, recordId);
        await writeAudit(db, actor, "read", "care_record", detail.id, detail.homeId);
        return detail;
      });
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }

  @Post("handover")
  async create(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = parseSaveBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await saveHandoverDraft(db, actor, input);
        await writeAudit(db, actor, "write", "care_record", created.id, created.homeId);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Put("handover/:recordId")
  async update(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = parseSaveBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const updated = await saveHandoverDraft(db, actor, input, recordId);
        await writeAudit(db, actor, "write", "care_record", updated.id, updated.homeId);
        return updated;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post("handover/:recordId/submit")
  async submit(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const patch =
      typeof body === "object" && body !== null ? parsePartial(body as Record<string, unknown>) : undefined;
    try {
      return await withRequestContext(actor, async (db) => {
        const submitted = await submitHandover(db, actor, recordId, patch);
        await writeAudit(db, actor, "write", "care_record", submitted.id, submitted.homeId);
        return submitted;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post("handover/:recordId/sign")
  async sign(@Req() request: AuditRequest, @Param("recordId") recordId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const signed = await signHandover(db, actor, recordId);
        await writeAudit(db, actor, "write", "care_record", signed.id, signed.homeId);
        return signed;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseSaveBody(body: unknown): SaveHandoverInput {
  if (!body || typeof body !== "object") throw new BadRequestException("Send a handover body.");
  const record = body as Record<string, unknown>;
  const partial = parsePartial(record);
  if (typeof record.homeId !== "string" || !record.homeId) {
    throw new BadRequestException("Choose a home.");
  }
  if (typeof record.occurredAt !== "string" || !record.occurredAt) {
    throw new BadRequestException("Enter when the handover is for.");
  }
  if (typeof record.summary !== "string") throw new BadRequestException("Write the handover summary.");
  return {
    homeId: record.homeId,
    occurredAt: record.occurredAt,
    summary: record.summary,
    ...partial,
  };
}

function parsePartial(record: Record<string, unknown>): Partial<SaveHandoverInput> {
  const fields: Partial<SaveHandoverInput> = {};
  if (typeof record.homeId === "string") fields.homeId = record.homeId;
  if (typeof record.childId === "string") fields.childId = record.childId;
  if (typeof record.occurredAt === "string") fields.occurredAt = record.occurredAt;
  if (typeof record.summary === "string") fields.summary = record.summary;
  if (typeof record.risks === "string") fields.risks = record.risks;
  if (typeof record.tasks === "string") fields.tasks = record.tasks;
  if (typeof record.fromShift === "string") fields.fromShift = record.fromShift;
  if (typeof record.toShift === "string") fields.toShift = record.toShift;
  if (typeof record.notes === "string") fields.notes = record.notes;
  if (record.checks && typeof record.checks === "object") {
    const checks = record.checks as Record<string, unknown>;
    fields.checks = {
      medicationCounted: Boolean(checks.medicationCounted),
      keysHanded: Boolean(checks.keysHanded),
      pettyCash: Boolean(checks.pettyCash),
      sharpsLocked: Boolean(checks.sharpsLocked),
      doorAlarm: Boolean(checks.doorAlarm),
      vehicleKeys: Boolean(checks.vehicleKeys),
    };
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
