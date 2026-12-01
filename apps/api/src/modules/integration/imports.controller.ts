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
import {
  AccessDeniedError,
  SessionGuard,
  withRequestContext,
  type RequestContext,
  type RequestDb,
} from "../tenancy/public";
import {
  confirmImport,
  createImport,
  getImport,
  ImportValidationError,
  listImports,
} from "./imports";

@Controller("imports")
@UseGuards(SessionGuard)
export class ImportsController {
  // T-044. FR-WF-3 / FR-INT-3.
  @Get()
  async list(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const imports = await listImports(db, actor);
      await writeAudit(db, actor, "read", "data_import", actor.tenantId);
      return { imports };
    });
  }

  @Get(":importId")
  async detail(@Req() request: AuditRequest, @Param("importId") importId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await getImport(db, actor, importId);
        await writeAudit(db, actor, "read", "data_import", detail.id);
        return detail;
      });
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }

  @Post()
  async create(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send an import body.");
    const record = body as Record<string, unknown>;
    const type = typeof record.type === "string" ? record.type : "";
    const csv = typeof record.csv === "string" ? record.csv : "";
    if (!type) throw new BadRequestException("Choose an import type.");
    if (!csv.trim()) throw new BadRequestException("Paste the CSV text.");
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await createImport(db, actor, {
          type,
          csv,
          ...(typeof record.fileName === "string" ? { fileName: record.fileName } : {}),
        });
        await writeAudit(db, actor, "write", "data_import", created.id);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":importId/confirm")
  async confirm(@Req() request: AuditRequest, @Param("importId") importId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const confirmed = await confirmImport(db, actor, importId);
        await writeAudit(db, actor, "write", "data_import", confirmed.id);
        return confirmed;
      });
    } catch (error) {
      throw mapWriteError(error);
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

function mapWriteError(error: unknown): never {
  if (error instanceof ImportValidationError) throw new BadRequestException(error.message);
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
    authorityId: null,
    clientId: null,
    ip: null,
    requestId: null,
  });
}
