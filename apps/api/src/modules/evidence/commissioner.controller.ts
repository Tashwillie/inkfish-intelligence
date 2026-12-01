import { Controller, ForbiddenException, Get, NotFoundException, Param, Req, UseGuards } from "@nestjs/common";
import { recordAudit, type AuditRequest } from "../audit/public";
import { AccessDeniedError, SessionGuard, withRequestContext, type RequestContext, type RequestDb } from "../tenancy/public";
import { commissionerChildPacks, commissionerOverview } from "./commissioner";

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

function mapError(error: unknown): never {
  if (error instanceof AccessDeniedError) throw new NotFoundException();
  throw error;
}

async function writeAudit(
  db: RequestDb,
  actor: RequestContext,
  action: "read",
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
