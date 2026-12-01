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
import { AccessDeniedError, SessionGuard, withRequestContext, type RequestContext, type RequestDb } from "../tenancy/public";
import { getCarePlans, getRiskAssessment } from "./plans";
import { getYoungPerson, listYoungPeople, type YoungPeopleFilter, type YoungPersonSummary } from "./young-people";

const tenantWide = new Set(["responsible_individual", "tenant_admin"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Controller("young-people")
@UseGuards(SessionGuard)
export class YoungPeopleController {
  @Get()
  async list(
    @Req() request: AuditRequest,
    @Query("status") status?: string,
    @Query("homeId") homeId?: string,
  ) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const list = await listYoungPeople(db, actor, parseListFilter(status, homeId));
      await auditListRead(db, actor, list.people);
      return list;
    });
  }

  @Get(":childId/plans")
  async plans(@Req() request: AuditRequest, @Param("childId") childId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const view = await getCarePlans(db, actor, childId);
        await writeRead(db, actor, "plan", view.person.id, view.person.homeId);
        return view;
      });
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }

  @Get(":childId/risk")
  async risk(@Req() request: AuditRequest, @Param("childId") childId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const view = await getRiskAssessment(db, actor, childId);
        await writeRead(db, actor, "plan", view.person.id, view.person.homeId);
        return view;
      });
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }

  @Get(":childId")
  async one(
    @Req() request: AuditRequest,
    @Param("childId") childId: string,
    @Query("type") type?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const record = await getYoungPerson(db, actor, childId, parsePersonFilter(type, from, to));
        await writeRead(db, actor, "child", record.person.id, record.person.homeId);
        return record;
      });
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }
}

function parseListFilter(status?: string, homeId?: string): YoungPeopleFilter {
  const filter: YoungPeopleFilter = {};
  if (status === "current" || status === "former" || status === "all") filter.status = status;
  if (homeId) filter.homeId = homeId;
  return filter;
}

function parsePersonFilter(type?: string, from?: string, to?: string): YoungPeopleFilter {
  const filter: YoungPeopleFilter = {};
  if (type) filter.type = type;
  if (from) filter.from = from;
  if (to) filter.to = to;
  return filter;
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

async function auditListRead(db: RequestDb, actor: RequestContext, people: readonly YoungPersonSummary[]) {
  const homes = [...new Set(people.map((person) => person.homeId))];
  if (homes.length === 0) {
    const homeId = tenantWide.has(actor.role)
      ? null
      : actor.homeIds.find((id) => uuidPattern.test(id)) ?? null;
    if (!tenantWide.has(actor.role) && !homeId) throw new AccessDeniedError();
    await writeRead(db, actor, "child", actor.tenantId, homeId);
    return;
  }
  for (const homeId of homes) {
    await writeRead(db, actor, "child", homeId, homeId);
  }
}

async function writeRead(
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
