import { Controller, ForbiddenException, Get, Req, UseGuards } from "@nestjs/common";
import { recordAudit, type AuditRequest } from "../audit/public";
import { AccessDeniedError } from "./access";
import { currentAccount, listHomes, type HomeSummary } from "./homes";
import { withRequestContext, type RequestContext, type RequestDb } from "./request-context";
import { SessionGuard } from "./session-guard";

const tenantWide = new Set(["responsible_individual", "tenant_admin"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Controller()
@UseGuards(SessionGuard)
export class AccountController {
  @Get("homes")
  async homes(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const list = await listHomes(db, actor);
      await auditHomeRead(db, actor, list.homes);
      return list;
    });
  }

  @Get("me")
  async me(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const account = await currentAccount(db, actor);
      await auditAccountRead(db, actor);
      return account;
    });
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

async function auditHomeRead(db: RequestDb, actor: RequestContext, homes: readonly HomeSummary[]) {
  const returned = homes.map((home) => home.id);
  const targets = returned.length > 0 ? returned : actor.homeIds.filter((id) => uuidPattern.test(id));
  if (targets.length === 0 && tenantWide.has(actor.role)) {
    await writeRead(db, actor, "home", actor.tenantId, null);
    return;
  }
  for (const homeId of targets) {
    await writeRead(db, actor, "home", homeId, homeId);
  }
}

async function auditAccountRead(db: RequestDb, actor: RequestContext) {
  const homeId = tenantWide.has(actor.role) ? null : actor.homeIds.find((id) => uuidPattern.test(id)) ?? null;
  if (!tenantWide.has(actor.role) && actor.role !== "commissioner" && !homeId) throw new AccessDeniedError();
  await writeRead(db, actor, "app_user", actor.userId, homeId);
}

async function writeRead(db: RequestDb, actor: RequestContext, objectType: string, objectId: string, homeId: string | null) {
  await recordAudit(db, actor, {
    actorType: "user",
    action: "read",
    objectType,
    objectId,
    homeId,
    authorityId: actor.role === "commissioner" ? actor.authorityId : null,
    clientId: null,
    ip: null,
    requestId: null,
  });
}
