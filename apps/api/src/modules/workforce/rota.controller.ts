import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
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
  createLeaveRequest,
  createShift,
  decideLeaveRequest,
  importRotaCsv,
  listRotaBoard,
  RotaValidationError,
  type CreateLeaveInput,
  type CreateShiftInput,
} from "./rota";

@Controller()
@UseGuards(SessionGuard)
export class RotaController {
  // T-043. FR-WF-1 / I5.
  @Get("rota")
  async board(
    @Req() request: AuditRequest,
    @Query("weekStart") weekStart?: string,
    @Query("homeId") homeId?: string,
  ) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const board = await listRotaBoard(db, actor, {
        ...(weekStart ? { weekStart } : {}),
        ...(homeId ? { homeId } : {}),
      });
      await writeAudit(db, actor, "read", "staff_shift", actor.tenantId, board.homeId);
      return board;
    });
  }

  @Post("rota/shifts")
  async addShift(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = parseShiftBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await createShift(db, actor, input);
        await writeAudit(db, actor, "write", "staff_shift", created.id, created.homeId);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post("rota/import")
  async importCsv(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a CSV body.");
    const csv = (body as { csv?: unknown }).csv;
    if (typeof csv !== "string" || !csv.trim()) {
      throw new BadRequestException("Paste the rota CSV text.");
    }
    try {
      return await withRequestContext(actor, async (db) => {
        const report = await importRotaCsv(db, actor, csv);
        await writeAudit(db, actor, "write", "staff_shift", actor.tenantId, actor.homeIds[0] ?? null);
        return report;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post("leave")
  async createLeave(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = parseLeaveBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await createLeaveRequest(db, actor, input);
        await writeAudit(db, actor, "write", "leave_request", created.id, null);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post("leave/:leaveId/:decision")
  async decide(
    @Req() request: AuditRequest,
    @Param("leaveId") leaveId: string,
    @Param("decision") decision: string,
  ) {
    const actor = requiredActor(request);
    if (decision !== "approved" && decision !== "rejected" && decision !== "cancelled") {
      throw new BadRequestException("Decision must be approved, rejected or cancelled.");
    }
    try {
      return await withRequestContext(actor, async (db) => {
        const updated = await decideLeaveRequest(db, actor, leaveId, decision);
        await writeAudit(db, actor, "write", "leave_request", updated.id, null);
        return updated;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseShiftBody(body: unknown): CreateShiftInput {
  if (!body || typeof body !== "object") throw new BadRequestException("Send a shift body.");
  const record = body as Record<string, unknown>;
  if (typeof record.homeId !== "string" || !record.homeId) throw new BadRequestException("Choose a home.");
  if (typeof record.staffId !== "string" || !record.staffId) {
    throw new BadRequestException("Choose a staff member.");
  }
  if (typeof record.startsAt !== "string" || !record.startsAt) {
    throw new BadRequestException("Enter when the shift starts.");
  }
  if (typeof record.endsAt !== "string" || !record.endsAt) {
    throw new BadRequestException("Enter when the shift ends.");
  }
  return {
    homeId: record.homeId,
    staffId: record.staffId,
    startsAt: record.startsAt,
    endsAt: record.endsAt,
  };
}

function parseLeaveBody(body: unknown): CreateLeaveInput {
  if (!body || typeof body !== "object") throw new BadRequestException("Send a leave body.");
  const record = body as Record<string, unknown>;
  if (typeof record.staffId !== "string" || !record.staffId) {
    throw new BadRequestException("Choose a staff member.");
  }
  if (typeof record.startsOn !== "string" || !record.startsOn) {
    throw new BadRequestException("Enter the leave start date.");
  }
  if (typeof record.endsOn !== "string" || !record.endsOn) {
    throw new BadRequestException("Enter the leave end date.");
  }
  const input: CreateLeaveInput = {
    staffId: record.staffId,
    startsOn: record.startsOn,
    endsOn: record.endsOn,
  };
  if (typeof record.reason === "string") input.reason = record.reason;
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
  if (error instanceof RotaValidationError) throw new BadRequestException(error.message);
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
