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
  createSupervision,
  getSupervision,
  listSupervisionBoard,
  SupervisionValidationError,
  updateSupervisionNotes,
  type SaveSupervisionInput,
  type SupervisionNotes,
  type UpdateSupervisionNotesInput,
} from "./supervision";

@Controller("supervision")
@UseGuards(SessionGuard)
export class SupervisionController {
  // T-042. FR-WF-1.
  @Get()
  async board(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const board = await listSupervisionBoard(db, actor);
      await writeAudit(db, actor, "read", "supervision", actor.tenantId, actor.homeIds[0] ?? null);
      return board;
    });
  }

  @Get(":supervisionId")
  async detail(@Req() request: AuditRequest, @Param("supervisionId") supervisionId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const record = await getSupervision(db, actor, supervisionId);
        await writeAudit(db, actor, "read", "supervision", record.id, null);
        return record;
      });
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }

  @Post()
  async create(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = parseCreateBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await createSupervision(db, actor, input);
        await writeAudit(db, actor, "write", "supervision", created.id, null);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Put(":supervisionId")
  async update(
    @Req() request: AuditRequest,
    @Param("supervisionId") supervisionId: string,
    @Body() body: unknown,
  ) {
    const actor = requiredActor(request);
    const input = parseUpdateBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const updated = await updateSupervisionNotes(db, actor, supervisionId, input);
        await writeAudit(db, actor, "write", "supervision", updated.id, null);
        return updated;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseCreateBody(body: unknown): SaveSupervisionInput {
  if (!body || typeof body !== "object") throw new BadRequestException("Send a supervision body.");
  const record = body as Record<string, unknown>;
  if (typeof record.staffId !== "string" || !record.staffId) {
    throw new BadRequestException("Choose the staff member.");
  }
  if (typeof record.supervisorId !== "string" || !record.supervisorId) {
    throw new BadRequestException("Choose the supervisor.");
  }
  if (typeof record.nextDue !== "string" || !record.nextDue) {
    throw new BadRequestException("Enter the next due date.");
  }
  const input: SaveSupervisionInput = {
    staffId: record.staffId,
    supervisorId: record.supervisorId,
    nextDue: record.nextDue,
  };
  if (record.heldAt === null) input.heldAt = null;
  else if (typeof record.heldAt === "string") input.heldAt = record.heldAt;
  if (record.notes && typeof record.notes === "object") {
    input.notes = parseNotes(record.notes as Record<string, unknown>);
  }
  return input;
}

function parseUpdateBody(body: unknown): UpdateSupervisionNotesInput {
  if (!body || typeof body !== "object") throw new BadRequestException("Send the notes body.");
  const record = body as Record<string, unknown>;
  if (!record.notes || typeof record.notes !== "object") {
    throw new BadRequestException("Enter the supervision notes.");
  }
  const input: UpdateSupervisionNotesInput = {
    notes: parseNotes(record.notes as Record<string, unknown>),
  };
  if (typeof record.nextDue === "string") input.nextDue = record.nextDue;
  if (record.heldAt === null) input.heldAt = null;
  else if (typeof record.heldAt === "string") input.heldAt = record.heldAt;
  return input;
}

function parseNotes(raw: Record<string, unknown>): Partial<SupervisionNotes> {
  const notes: Partial<SupervisionNotes> = {};
  if (typeof raw.wellbeing === "string") notes.wellbeing = raw.wellbeing;
  if (typeof raw.practice === "string") notes.practice = raw.practice;
  if (typeof raw.safeguarding === "string") notes.safeguarding = raw.safeguarding;
  if (typeof raw.learning === "string") notes.learning = raw.learning;
  if (typeof raw.actions === "string") notes.actions = raw.actions;
  return notes;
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
  if (error instanceof SupervisionValidationError) throw new BadRequestException(error.message);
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
