import { BadRequestException, Body, Controller, ForbiddenException, Get, Post, Req, UseGuards } from "@nestjs/common";
import { recordAudit, type AuditRequest } from "../audit/public";
import { AccessDeniedError, SessionGuard, withRequestContext, type RequestContext, type RequestDb } from "./public";
import { AgreementValidationError, listAgreements, recordAgreement } from "./agreements";

@Controller("agreements")
@UseGuards(SessionGuard)
export class AgreementsController {
  @Get()
  async list(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const agreements = await listAgreements(db, actor);
      await writeAudit(db, actor, "read", "data_sharing_agreement", actor.tenantId);
      return { agreements };
    });
  }

  @Post()
  async record(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Record the signature date.");
    const record = body as Record<string, unknown>;
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await recordAgreement(db, actor, {
          authorityId: typeof record.authorityId === "string" ? record.authorityId : "",
          signedOn: typeof record.signedOn === "string" ? record.signedOn : "",
          expiresOn: typeof record.expiresOn === "string" ? record.expiresOn : null,
          reference: typeof record.reference === "string" ? record.reference : null,
        });
        await writeAudit(db, actor, "write", "data_sharing_agreement", saved.id);
        return saved;
      });
    } catch (error) {
      if (error instanceof AgreementValidationError) throw new BadRequestException(error.message);
      if (error instanceof AccessDeniedError) throw new ForbiddenException();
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
