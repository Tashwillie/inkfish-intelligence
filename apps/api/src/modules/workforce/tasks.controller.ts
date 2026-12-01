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
  completeTask,
  createTask,
  listTasksAndAlerts,
  TaskValidationError,
  type SaveTaskInput,
} from "./tasks";

@Controller("tasks")
@UseGuards(SessionGuard)
export class TasksController {
  @Get()
  async list(@Req() request: AuditRequest, @Query("tab") tab?: string) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const list = await listTasksAndAlerts(db, actor, { ...(tab ? { tab } : {}) });
      await writeAudit(db, actor, "read", "staff_task", actor.tenantId, actor.homeIds[0] ?? null);
      return list;
    });
  }

  @Post()
  async create(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = parseSaveBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await createTask(db, actor, input);
        await writeAudit(db, actor, "write", "staff_task", created.id, created.homeId);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":taskId/complete")
  async complete(@Req() request: AuditRequest, @Param("taskId") taskId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const done = await completeTask(db, actor, taskId);
        await writeAudit(db, actor, "write", "staff_task", done.id, done.homeId);
        return done;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseSaveBody(body: unknown): SaveTaskInput {
  if (!body || typeof body !== "object") throw new BadRequestException("Send a task body.");
  const record = body as Record<string, unknown>;
  if (typeof record.title !== "string" || !record.title.trim()) {
    throw new BadRequestException("Enter a task title.");
  }
  if (typeof record.homeId !== "string" || !record.homeId) {
    throw new BadRequestException("Choose a home.");
  }
  const input: SaveTaskInput = { title: record.title, homeId: record.homeId };
  if (typeof record.ownerUserId === "string") input.ownerUserId = record.ownerUserId;
  if (typeof record.childId === "string") input.childId = record.childId;
  if (typeof record.source === "string") input.source = record.source;
  if (record.priority === "high" || record.priority === "medium" || record.priority === "low") {
    input.priority = record.priority;
  }
  if (typeof record.dueAt === "string") input.dueAt = record.dueAt;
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
  if (error instanceof TaskValidationError) throw new BadRequestException(error.message);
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
