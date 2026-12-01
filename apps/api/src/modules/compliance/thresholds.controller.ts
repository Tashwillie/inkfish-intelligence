import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  Res,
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
import { listGroupHomes } from "./group";
import { readinessBoard } from "./readiness";
import { buildReadinessPdf } from "./readiness-pdf";
import {
  addReg44Recommendation,
  listReg44Visits,
  logReg44Visit,
  Reg44ValidationError,
} from "./reg44";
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
  @Get("group")
  async group(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const homes = await listGroupHomes(db, actor);
      await writeAudit(db, actor, "read", "home", actor.tenantId);
      return { homes };
    });
  }

  @Get("reg44")
  async reg44(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const visits = await listReg44Visits(db, actor);
      await writeAudit(db, actor, "read", "reg44_visit", actor.tenantId);
      return { visits };
    });
  }

  @Post("reg44")
  async logVisit(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a visit.");
    const record = body as Record<string, unknown>;
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await logReg44Visit(db, actor, {
          homeId: typeof record.homeId === "string" ? record.homeId : "",
          visitedOn: typeof record.visitedOn === "string" ? record.visitedOn : "",
          visitorName: typeof record.visitorName === "string" ? record.visitorName : "",
          visitType: typeof record.visitType === "string" ? record.visitType : "",
          childrenSpokenTo: Number(record.childrenSpokenTo),
          childrenLivingThere: Number(record.childrenLivingThere),
          reportReceivedOn: typeof record.reportReceivedOn === "string" ? record.reportReceivedOn : null,
          sentToOfstedOn: typeof record.sentToOfstedOn === "string" ? record.sentToOfstedOn : null,
        });
        await writeAudit(db, actor, "write", "reg44_visit", saved.id);
        return saved;
      });
    } catch (error) {
      throw mapReg44(error);
    }
  }

  @Post("reg44/:visitId/recommendations")
  async recommend(@Req() request: AuditRequest, @Param("visitId") visitId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a recommendation.");
    const record = body as Record<string, unknown>;
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await addReg44Recommendation(db, actor, visitId, {
          body: typeof record.body === "string" ? record.body : "",
          standardCode: typeof record.standardCode === "string" ? record.standardCode : "",
          ownerId: typeof record.ownerId === "string" ? record.ownerId : actor.userId,
          dueOn: typeof record.dueOn === "string" ? record.dueOn : "",
        });
        await writeAudit(db, actor, "write", "reg44_recommendation", saved.id);
        return saved;
      });
    } catch (error) {
      throw mapReg44(error);
    }
  }

  @Get("actions")
  async actions(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const items = await listActions(db, actor);
      await writeAudit(db, actor, "read", "compliance_action", actor.tenantId);
      return { items };
    });
  }

  @Get("readiness.pdf")
  @Header("Cache-Control", "private, no-store")
  async readinessPdf(
    @Req() request: AuditRequest,
    @Res() response: { setHeader: (name: string, value: string) => void; send: (body: Buffer) => void },
  ) {
    const actor = requiredActor(request);
    const pdf = await withRequestContext(actor, async (db) => {
      const board = await readinessBoard(db, actor);
      await writeAudit(db, actor, "read", "rule_result", actor.tenantId);
      return buildReadinessPdf(board.standards);
    });
    response.setHeader("Content-Type", "application/pdf");
    response.setHeader("Content-Disposition", 'attachment; filename="readiness.pdf"');
    response.send(pdf);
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
      if (error instanceof ThresholdValidationError || error instanceof Reg44ValidationError) {
        throw new BadRequestException(error.message);
      }
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }
}

function mapReg44(error: unknown): never {
  if (error instanceof Reg44ValidationError) throw new BadRequestException(error.message);
  if (error instanceof AccessDeniedError) throw new NotFoundException();
  throw error;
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
