import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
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
  AssignmentValidationError,
  createAssignment,
  dispatchLearningReminders,
  listAssignments,
  type CreateAssignmentInput,
} from "./assignments";
import {
  AttemptValidationError,
  commitAttemptCmi,
  getAttemptDetail,
  listMyLearning,
  startOrResumeAttempt,
  type CmiCommitInput,
} from "./attempts";

@Controller("learning")
@UseGuards(SessionGuard)
export class LearningController {
  // T-052. FR-LMS-2.
  @Get()
  async board(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const board = await listMyLearning(db, actor);
      await writeAudit(db, actor, "read", "course_attempt", actor.userId);
      return board;
    });
  }

  // T-053. FR-LMS-4.
  @Get("assignments")
  async assignments(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const board = await listAssignments(db, actor);
      await writeAudit(db, actor, "read", "course_assignment", actor.tenantId);
      return board;
    });
  }

  @Post("assignments")
  async assign(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object")
      throw new BadRequestException("Send an assignment body.");
    const record = body as Record<string, unknown>;
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await createAssignment(db, actor, parseAssignmentBody(record));
        await writeAudit(db, actor, "write", "course_assignment", created.id);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post("reminders/run")
  async runReminders(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const result = await dispatchLearningReminders(db, actor);
        await writeAudit(db, actor, "write", "learning_reminder", actor.tenantId);
        return result;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post("attempts")
  async start(
    @Req() request: AuditRequest,
    @Body() body: unknown,
    @Headers("x-forwarded-proto") proto: string | undefined,
    @Headers("host") host: string | undefined,
  ) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a course id.");
    const courseId = String((body as Record<string, unknown>).courseId ?? "");
    if (!courseId) throw new BadRequestException("Choose a course to play.");
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await startOrResumeAttempt(db, actor, courseId, publicBase(proto, host));
        await writeAudit(db, actor, "write", "course_attempt", detail.id);
        return detail;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Get("attempts/:attemptId")
  async detail(
    @Req() request: AuditRequest,
    @Param("attemptId") attemptId: string,
    @Headers("x-forwarded-proto") proto: string | undefined,
    @Headers("host") host: string | undefined,
  ) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await getAttemptDetail(db, actor, attemptId, publicBase(proto, host));
        await writeAudit(db, actor, "read", "course_attempt", detail.id);
        return detail;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post("attempts/:attemptId/cmi")
  async commit(
    @Req() request: AuditRequest,
    @Param("attemptId") attemptId: string,
    @Body() body: unknown,
    @Headers("x-forwarded-proto") proto: string | undefined,
    @Headers("host") host: string | undefined,
  ) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send CMI data.");
    const record = body as Record<string, unknown>;
    const input = parseCmiCommit(record);
    try {
      return await withRequestContext(actor, async (db) => {
        const updated = await commitAttemptCmi(
          db,
          actor,
          attemptId,
          input,
          publicBase(proto, host),
        );
        await writeAudit(db, actor, "write", "course_attempt", updated.id);
        if (updated.certificateIssued && updated.certificateId) {
          await writeAudit(db, actor, "write", "certificate", updated.certificateId);
        }
        return updated;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseAssignmentBody(record: Record<string, unknown>): CreateAssignmentInput {
  const input: CreateAssignmentInput = {
    courseId: typeof record.courseId === "string" ? record.courseId : "",
    assigneeType: typeof record.assigneeType === "string" ? record.assigneeType : "",
  };
  if (typeof record.assigneeUserId === "string") input.assigneeUserId = record.assigneeUserId;
  if (typeof record.assigneeRole === "string") input.assigneeRole = record.assigneeRole;
  if (typeof record.assigneeHomeId === "string") input.assigneeHomeId = record.assigneeHomeId;
  if (typeof record.dueAt === "string" || record.dueAt === null) input.dueAt = record.dueAt;
  if (typeof record.reason === "string" || record.reason === null) input.reason = record.reason;
  return input;
}

function parseCmiCommit(record: Record<string, unknown>): CmiCommitInput {
  const input: CmiCommitInput = {};
  if (record.cmiData && typeof record.cmiData === "object" && !Array.isArray(record.cmiData)) {
    input.cmiData = record.cmiData as Record<string, unknown>;
  }
  if (typeof record.completionStatus === "string") input.completionStatus = record.completionStatus;
  if (typeof record.successStatus === "string") input.successStatus = record.successStatus;
  if (record.score === null) input.score = null;
  else if (record.score !== undefined && Number.isFinite(Number(record.score))) {
    input.score = Number(record.score);
  }
  if (typeof record.bookmark === "string" || record.bookmark === null)
    input.bookmark = record.bookmark;
  if (typeof record.totalTime === "string" || record.totalTime === null)
    input.totalTime = record.totalTime;
  return input;
}

function publicBase(proto: string | undefined, host: string | undefined): string {
  return (
    process.env.API_PUBLIC_URL?.trim() ||
    (host ? `${proto === "https" ? "https" : "http"}://${host}` : process.env.API_URL) ||
    "http://localhost:4000"
  );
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
  if (error instanceof AttemptValidationError || error instanceof AssignmentValidationError) {
    throw new BadRequestException(error.message);
  }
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
