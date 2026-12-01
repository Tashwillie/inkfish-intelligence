import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Post,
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
import {
  administerMedication,
  getMedicationBoard,
  type AdministerInput,
  type MedicationOutcome,
} from "./medication";
import { RecordBodyValidationError } from "./validate-body";

@Controller("medication")
@UseGuards(SessionGuard)
export class MedicationController {
  @Get()
  async board(
    @Req() request: AuditRequest,
    @Query("childId") childId?: string,
    @Query("weekStart") weekStart?: string,
  ) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const board = await getMedicationBoard(db, actor, {
        ...(childId ? { childId } : {}),
        ...(weekStart ? { weekStart } : {}),
      });
      await writeAudit(
        db,
        actor,
        "read",
        "care_record",
        actor.tenantId,
        board.today[0]?.homeId ?? board.due[0]?.homeId ?? null,
      );
      return board;
    });
  }

  @Post()
  async administer(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = parseAdministerBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const row = await administerMedication(db, actor, input);
        await writeAudit(db, actor, "write", "care_record", row.id, row.homeId);
        return row;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseAdministerBody(body: unknown): AdministerInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new BadRequestException("Send a medication administration body.");
  }
  const record = body as Record<string, unknown>;
  const childId = typeof record.childId === "string" ? record.childId : "";
  const occurredAt = typeof record.occurredAt === "string" ? record.occurredAt : "";
  const medicationName = typeof record.medicationName === "string" ? record.medicationName : "";
  const dose = typeof record.dose === "string" ? record.dose : "";
  const givenBy = typeof record.givenBy === "string" ? record.givenBy : "";
  const secondChecker = typeof record.secondChecker === "string" ? record.secondChecker : "";
  const outcome = parseOutcome(record.outcome);
  if (!childId || !occurredAt || !medicationName.trim() || !dose.trim() || !givenBy.trim() || !secondChecker.trim()) {
    throw new BadRequestException("Choose a young person, medicine, dose, time, and both signatures.");
  }
  const input: AdministerInput = {
    childId,
    occurredAt,
    medicationName,
    dose,
    outcome,
    givenBy,
    secondChecker,
  };
  if (typeof record.scheduledAt === "string") input.scheduledAt = record.scheduledAt;
  if (record.isPrn === true || outcome === "prn") input.isPrn = true;
  if (typeof record.reason === "string") input.reason = record.reason;
  if (typeof record.notes === "string") input.notes = record.notes;
  return input;
}

function parseOutcome(value: unknown): MedicationOutcome {
  if (
    value === "given" ||
    value === "refused" ||
    value === "omitted" ||
    value === "withheld" ||
    value === "error" ||
    value === "prn"
  ) {
    return value;
  }
  throw new BadRequestException("Choose an outcome.");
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
    if (error instanceof RecordBodyValidationError) throw new BadRequestException(error.message);
    throw error;
  }
}

function mapWriteError(error: unknown): never {
  if (error instanceof RecordBodyValidationError) throw new BadRequestException(error.message);
  if (error instanceof AccessDeniedError) throw new NotFoundException();
  if (
    error instanceof BadRequestException ||
    error instanceof NotFoundException ||
    error instanceof ForbiddenException
  ) {
    throw error;
  }
  throw error;
}

async function writeAudit(
  db: RequestDb,
  actor: RequestContext,
  action: "read" | "write",
  objectType: string,
  objectId: string,
  homeId: string | null,
) {
  await recordAudit(db, actor, {
    actorType: "user",
    action,
    objectType,
    objectId,
    homeId,
    authorityId: null,
    clientId: null,
    ip: null,
    requestId: null,
  });
}
