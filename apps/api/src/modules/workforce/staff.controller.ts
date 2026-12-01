import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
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
import { getStaffMember, listStaff } from "./staff";

@Controller("staff")
@UseGuards(SessionGuard)
export class StaffController {
  // T-041. FR-WF-1.
  @Get()
  async list(
    @Req() request: AuditRequest,
    @Query("status") status?: string,
    @Query("homeId") homeId?: string,
  ) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const list = await listStaff(db, actor, {
        ...(status ? { status } : {}),
        ...(homeId ? { homeId } : {}),
      });
      await writeAudit(db, actor, "staff_member", actor.tenantId, actor.homeIds[0] ?? null);
      return list;
    });
  }

  @Get(":staffId")
  async detail(@Req() request: AuditRequest, @Param("staffId") staffId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const profile = await getStaffMember(db, actor, staffId);
        await writeAudit(db, actor, "staff_member", profile.id, profile.homeIds[0] ?? null);
        return profile;
      });
    } catch (error) {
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

async function withActor<T>(actor: RequestContext, load: (db: RequestDb) => Promise<T>): Promise<T> {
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
  objectType: string,
  objectId: string,
  homeId: string | null,
) {
  await recordAudit(db, actor, {
    actorType: "user",
    action: "read",
    objectType,
    objectId,
    homeId,
    authorityId: null,
    clientId: null,
    ip: null,
    requestId: null,
  });
}
