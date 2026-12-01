import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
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
import { listActions } from "./actions-board";
import { readinessBoard } from "./readiness";
import { londonDay } from "./runner";
import {
  listOverdue,
  listThresholds,
  ThresholdValidationError,
  updateThreshold,
} from "./thresholds";

@Controller("compliance")
@UseGuards(SessionGuard)
export class ThresholdsController {
  // T-063. FR-CMP-4 / FR-CMP-5.
  @Get("actions")
  async actions(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const items = await listActions(db, actor);
      await writeAudit(db, actor, "read", "compliance_action", actor.tenantId);
      return { items };
    });
  }

  @Get("readiness")
  async readiness(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const board = await readinessBoard(db, actor);
      await writeAudit(db, actor, "read", "rule_result", actor.tenantId);
      return board;
    });
  }

  @Get("overdue")
  async overdue(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const items = await listOverdue(db, actor, londonDay(new Date()));
      await writeAudit(db, actor, "read", "compliance_threshold", actor.tenantId);
      return { items };
    });
  }

  @Get("thresholds")
  async thresholds(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const items = await listThresholds(db, actor);
      await writeAudit(db, actor, "read", "compliance_threshold", actor.tenantId);
      return { items };
    });
  }

  @Put("thresholds")
  async save(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a threshold.");
    const record = body as Record<string, unknown>;
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await updateThreshold(db, actor, {
          code: typeof record.code === "string" ? record.code : "",
          valueInt: Number(record.valueInt),
        });
        await writeAudit(db, actor, "write", "compliance_threshold", actor.tenantId);
        return saved;
      });
    } catch (error) {
      if (error instanceof ThresholdValidationError) throw new BadRequestException(error.message);
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }
}

function requiredActor(request: AuditRequest): RequestContext {
  const actor = request.auditContext;
  if (!actor) throw new ForbiddenException();
  return actor;
}

async function withActor<T>(
  actor: RequestContext,
  load: (db: RequestDb) => Promise<T>,
): Promise<T> {
  try {
    return await withRequestContext(actor, load);
  } catch (error) {
    if (error instanceof AccessDeniedError) throw new ForbiddenException();
    throw error;
  }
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
