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
import { AccessDeniedError, SessionGuard, withRequestContext, type RequestContext, type RequestDb } from "../tenancy/public";
import { commissionerChildPacks, commissionerOverview } from "./commissioner";
import { createRequest, listRequestThread, replyToRequest, RequestValidationError } from "./requests";

@Controller("portal")
@UseGuards(SessionGuard)
export class CommissionerPortalController {
  @Get("overview")
  async overview(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const children = await commissionerOverview(db, actor);
        await writeAudit(db, actor, "read", "evidence_pack", actor.tenantId);
        return { children };
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Get("requests")
  async requests(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const messages = await listRequestThread(db, actor);
        await writeAudit(db, actor, "read", "commissioner_request", actor.tenantId);
        return { messages };
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Post("requests")
  async ask(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    const record = asRecord(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await createRequest(db, actor, {
          evidencePackId: typeof record.evidencePackId === "string" ? record.evidencePackId : "",
          message: typeof record.message === "string" ? record.message : "",
        });
        await writeAudit(db, actor, "write", "commissioner_request", saved.id);
        return saved;
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Post("requests/reply")
  async reply(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    const record = asRecord(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await replyToRequest(db, actor, {
          evidencePackId: typeof record.evidencePackId === "string" ? record.evidencePackId : "",
          message: typeof record.message === "string" ? record.message : "",
        });
        await writeAudit(db, actor, "write", "commissioner_request", saved.id);
        return saved;
      });
    } catch (error) {
      throw mapError(error);
    }
  }

  @Get("children/:childId")
  async child(@Req() request: AuditRequest, @Param("childId") childId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const child = await commissionerChildPacks(db, actor, childId);
        await writeAudit(db, actor, "read", "evidence_pack", child.childId);
        return child;
      });
    } catch (error) {
      throw mapError(error);
    }
  }
}

function requiredActor(request: AuditRequest): RequestContext {
  const actor = request.auditContext;
  if (!actor) throw new ForbiddenException();
  return actor;
}

function asRecord(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object") throw new BadRequestException("Send a message.");
  return body as Record<string, unknown>;
}

function mapError(error: unknown): never {
  if (error instanceof RequestValidationError) throw new BadRequestException(error.message);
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
    authorityId: actor.authorityId,
    clientId: null,
    ip: null,
    requestId: null,
  });
}
