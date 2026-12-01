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
  acknowledgeNotification,
  getIncident,
  listIncidents,
  recordNotification,
  saveIncidentDraft,
  signIncident,
  submitIncident,
  type IncidentsFilter,
  type RecordNotificationInput,
  type SaveIncidentInput,
} from "./incidents";
import { RecordBodyValidationError } from "./validate-body";

@Controller("incidents")
@UseGuards(SessionGuard)
export class IncidentsController {
  @Get()
  async list(
    @Req() request: AuditRequest,
    @Query("tab") tab?: string,
    @Query("homeId") homeId?: string,
    @Query("status") status?: string,
  ) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const list = await listIncidents(db, actor, parseFilter(tab, homeId, status));
      await writeRead(db, actor, "care_record", actor.tenantId, firstHome(list.incidents, actor));
      return list;
    });
  }

  @Get(":recordId")
  async one(@Req() request: AuditRequest, @Param("recordId") recordId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await getIncident(db, actor, recordId);
        await writeRead(db, actor, "care_record", detail.id, detail.homeId);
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
    const input = parseSaveBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await saveIncidentDraft(db, actor, input);
        await writeWrite(db, actor, created.id, created.homeId);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Put(":recordId")
  async update(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = parseSaveBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const updated = await saveIncidentDraft(db, actor, input, recordId);
        await writeWrite(db, actor, updated.id, updated.homeId);
        return updated;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/submit")
  async submit(@Req() request: AuditRequest, @Param("recordId") recordId: string, @Body() body: unknown) {
    const actor = requiredActor(request);
    const input = body && typeof body === "object" ? parseOptionalSaveBody(body) : undefined;
    try {
      return await withRequestContext(actor, async (db) => {
        const submitted = await submitIncident(db, actor, recordId, input);
        await writeWrite(db, actor, submitted.id, submitted.homeId);
        return submitted;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/sign")
  async sign(@Req() request: AuditRequest, @Param("recordId") recordId: string) {
    const actor = requiredActor(request);
    try {
      return await withRequestContext(actor, async (db) => {
        const signed = await signIncident(db, actor, recordId);
        await writeWrite(db, actor, signed.id, signed.homeId);
        return signed;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/notifications")
  async addNotification(
    @Req() request: AuditRequest,
    @Param("recordId") recordId: string,
    @Body() body: unknown,
  ) {
    const actor = requiredActor(request);
    const input = parseNotificationBody(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await recordNotification(db, actor, recordId, input);
        await recordAudit(db, actor, {
          actorType: "user",
          action: "write",
          objectType: "notification",
          objectId: detail.id,
          homeId: detail.homeId,
          authorityId: null,
          clientId: null,
          ip: null,
          requestId: null,
        });
        return detail;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post(":recordId/notifications/:notificationId/acknowledge")
  async acknowledge(
    @Req() request: AuditRequest,
    @Param("recordId") recordId: string,
    @Param("notificationId") notificationId: string,
    @Body() body: unknown,
  ) {
    const actor = requiredActor(request);
    const acknowledgedAt =
      typeof body === "object" &&
      body !== null &&
      typeof (body as { acknowledgedAt?: unknown }).acknowledgedAt === "string"
        ? (body as { acknowledgedAt: string }).acknowledgedAt
        : new Date().toISOString();
    try {
      return await withRequestContext(actor, async (db) => {
        const detail = await acknowledgeNotification(db, actor, recordId, notificationId, acknowledgedAt);
        await writeWrite(db, actor, detail.id, detail.homeId);
        return detail;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function parseFilter(tab?: string, homeId?: string, status?: string): IncidentsFilter {
  const filter: IncidentsFilter = {};
  if (tab === "all" || tab === "open" || tab === "physical" || tab === "missing" || tab === "notifiable") {
    filter.tab = tab;
  }
  if (homeId) filter.homeId = homeId;
  if (status === "all" || status === "draft" || status === "submitted" || status === "signed") {
    filter.status = status;
  }
  return filter;
}

function parseSaveBody(body: unknown): SaveIncidentInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new BadRequestException("Send an incident body.");
  }
  const record = body as Record<string, unknown>;
  const type = typeof record.type === "string" ? record.type : "";
  const childId = typeof record.childId === "string" ? record.childId : "";
  const occurredAt = typeof record.occurredAt === "string" ? record.occurredAt : "";
  const whatHappened = typeof record.whatHappened === "string" ? record.whatHappened : "";
  if (!childId || !occurredAt || !whatHappened.trim()) {
    throw new BadRequestException("Choose a young person, date and time, and write what happened.");
  }
  if (type !== "incident" && type !== "physical_intervention" && type !== "missing_episode") {
    throw new BadRequestException("Choose an incident type.");
  }
  const input: SaveIncidentInput = { type, childId, occurredAt, whatHappened };
  if (record.severity === "low" || record.severity === "medium" || record.severity === "high") {
    input.severity = record.severity;
  }
  if (typeof record.location === "string") input.location = record.location;
  if (typeof record.actionsTaken === "string") input.actionsTaken = record.actionsTaken;
  if (typeof record.peopleNotified === "string") input.peopleNotified = record.peopleNotified;
  if (typeof record.technique === "string") input.technique = record.technique;
  if (typeof record.durationMinutes === "number") input.durationMinutes = record.durationMinutes;
  if (typeof record.durationMinutes === "string" && record.durationMinutes.trim()) {
    input.durationMinutes = Number(record.durationMinutes);
  }
  if (typeof record.injuries === "string") input.injuries = record.injuries;
  if (typeof record.debrief === "string") input.debrief = record.debrief;
  if (typeof record.reportedAt === "string") input.reportedAt = record.reportedAt;
  if (typeof record.returnedAt === "string") input.returnedAt = record.returnedAt;
  if (record.riskLevel === "low" || record.riskLevel === "medium" || record.riskLevel === "high") {
    input.riskLevel = record.riskLevel;
  }
  if (typeof record.agenciesNotified === "string") input.agenciesNotified = record.agenciesNotified;
  if (typeof record.notes === "string") input.notes = record.notes;
  return input;
}

function parseOptionalSaveBody(body: unknown): Partial<SaveIncidentInput> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return {};
  try {
    return parseSaveBody(body);
  } catch {
    return {};
  }
}

function parseNotificationBody(body: unknown): RecordNotificationInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new BadRequestException("Send a notification body.");
  }
  const record = body as Record<string, unknown>;
  const recipient = typeof record.recipient === "string" ? record.recipient : "";
  const method = typeof record.method === "string" ? record.method : "";
  const sentAt = typeof record.sentAt === "string" ? record.sentAt : "";
  if (!recipient || !method || !sentAt) {
    throw new BadRequestException("Choose who was notified, how, and when.");
  }
  const input: RecordNotificationInput = {
    recipient: recipient as RecordNotificationInput["recipient"],
    method: method as RecordNotificationInput["method"],
    sentAt,
  };
  if (typeof record.notes === "string") input.notes = record.notes;
  if (typeof record.notifiedUserId === "string") input.notifiedUserId = record.notifiedUserId;
  if (typeof record.acknowledgedAt === "string") input.acknowledgedAt = record.acknowledgedAt;
  return input;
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

function firstHome(rows: readonly { homeId: string }[], actor: RequestContext): string | null {
  if (rows[0]) return rows[0].homeId;
  return actor.homeIds[0] ?? null;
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

async function writeWrite(db: RequestDb, actor: RequestContext, objectId: string, homeId: string) {
  await recordAudit(db, actor, {
    actorType: "user",
    action: "write",
    objectType: "care_record",
    objectId,
    homeId,
    authorityId: null,
    clientId: null,
    ip: null,
    requestId: null,
  });
}
