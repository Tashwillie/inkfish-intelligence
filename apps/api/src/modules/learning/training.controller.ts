import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { recordAudit, type AuditRequest } from "../audit/public";
import {
  AccessDeniedError,
  SessionGuard,
  withRequestContext,
  type RequestContext,
  type RequestDb,
} from "../tenancy/public";
import {
  attachQualificationEvidence,
  openQualificationEvidence,
  QualificationValidationError,
  recordExternalQualification,
  updateQualificationTimescale,
} from "../workforce/public";
import { listTrainingMatrix } from "./training";

@Controller("training")
@UseGuards(SessionGuard)
export class TrainingController {
  // T-054. FR-LMS-5 / FR-WF-2.
  @Get("matrix")
  async matrix(@Req() request: AuditRequest, @Query("homeId") homeId?: string) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const board = await listTrainingMatrix(db, actor, { homeId: homeId ?? null });
      await writeAudit(db, actor, "read", "training_matrix", actor.tenantId);
      return board;
    });
  }

  @Post("completions")
  async completions(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a qualification.");
    const record = body as Record<string, unknown>;
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await recordExternalQualification(db, actor, {
          staffId: typeof record.staffId === "string" ? record.staffId : "",
          type: typeof record.type === "string" ? record.type : "",
          achievedAt: typeof record.achievedAt === "string" ? record.achievedAt : null,
        });
        await writeAudit(db, actor, "write", "qualification", saved.id);
        return saved;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Put("timescales")
  async timescales(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a timescale.");
    const record = body as Record<string, unknown>;
    const type = typeof record.type === "string" ? record.type : "";
    const withinMonths = Number(record.withinMonths);
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await updateQualificationTimescale(db, actor, { type, withinMonths });
        await writeAudit(db, actor, "write", "qualification_timescale", actor.tenantId);
        return saved;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post("qualifications/:qualificationId/evidence")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async uploadEvidence(
    @Req() request: AuditRequest,
    @Param("qualificationId") qualificationId: string,
    @UploadedFile() file: { buffer?: Buffer; mimetype?: string } | undefined,
  ) {
    const actor = requiredActor(request);
    if (!file?.buffer || file.buffer.byteLength === 0) {
      throw new BadRequestException("Choose a PDF or image to upload.");
    }
    const bytes = file.buffer;
    const contentType = file.mimetype || "application/octet-stream";
    try {
      return await withRequestContext(actor, async (db) => {
        const saved = await attachQualificationEvidence(db, actor, qualificationId, {
          contentType,
          bytes: new Uint8Array(bytes),
        });
        await writeAudit(db, actor, "write", "qualification", saved.id);
        return saved;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Get("qualifications/:qualificationId/evidence")
  async downloadEvidence(
    @Req() request: AuditRequest,
    @Param("qualificationId") qualificationId: string,
    @Res()
    response: { setHeader: (name: string, value: string) => void; send: (body: Buffer) => void },
  ) {
    const actor = requiredActor(request);
    try {
      const file = await withRequestContext(actor, async (db) => {
        const evidence = await openQualificationEvidence(db, actor, qualificationId);
        await writeAudit(db, actor, "read", "qualification", qualificationId);
        return evidence;
      });
      response.setHeader("Content-Type", file.contentType);
      response.setHeader("Content-Disposition", `attachment; filename="${file.downloadName}"`);
      response.setHeader("Cache-Control", "private, no-store");
      response.send(file.bytes);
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

function mapWriteError(error: unknown): never {
  if (error instanceof QualificationValidationError) throw new BadRequestException(error.message);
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
