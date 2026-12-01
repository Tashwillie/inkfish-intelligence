import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Audited, type AuditRequest } from "../audit/public";
import { recordAudit } from "../audit/public";
import { AccessDeniedError } from "./access";
import { invitePerson, listDirectory, type InviteInput } from "./directory";
import { withRequestContext } from "./request-context";
import { SessionGuard } from "./session-guard";

const inviteErrors = {
  name: "Enter the person's name.",
  email: "Enter a work email.",
  role: "Choose a role.",
  home: "Choose a home.",
  authority: "Choose an authority.",
  duplicate: "That email is already in use.",
  organisation: "This organisation is not set up yet.",
} as const;

@Controller("users")
@UseGuards(SessionGuard)
export class UsersController {
  @Get()
  @Audited({ action: "read", objectType: "app_user", idParam: "tenantId" })
  async list(@Req() request: AuditRequest) {
    const actor = request.auditContext;
    if (!actor) throw new ForbiddenException();
    try {
      return await withRequestContext(actor, (db) => listDirectory(db, actor));
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new ForbiddenException();
      throw error;
    }
  }

  @Post()
  async invite(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = request.auditContext;
    if (!actor) throw new ForbiddenException();
    const input = inviteBody(body);
    if (!input) throw new BadRequestException(inviteErrors.role);
    try {
      const result = await withRequestContext(actor, async (db) => {
        const created = await invitePerson(db, actor, input);
        if (!created.ok) return created;
        await recordAudit(db, actor, {
          actorType: "user",
          action: "write",
          objectType: "app_user",
          objectId: created.id,
          homeId: input.homeId,
          authorityId: input.authorityId,
          clientId: null,
          ip: null,
          requestId: null,
        });
        return created;
      });
      if (!result.ok) throw new BadRequestException(inviteErrors[result.error]);
      return { id: result.id };
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ForbiddenException) throw error;
      if (error instanceof AccessDeniedError) throw new ForbiddenException();
      const code = postgresCode(error);
      if (code === "23505") throw new BadRequestException(inviteErrors.duplicate);
      if (code === "23503") throw new BadRequestException(inviteErrors.organisation);
      throw error;
    }
  }
}

function inviteBody(body: unknown): InviteInput | null {
  if (typeof body !== "object" || body === null) return null;
  const record = body as Record<string, unknown>;
  if (typeof record.name !== "string" || typeof record.email !== "string" || typeof record.role !== "string") {
    return null;
  }
  return {
    name: record.name,
    email: record.email,
    role: record.role,
    homeId: typeof record.homeId === "string" && record.homeId.length > 0 ? record.homeId : null,
    authorityId: typeof record.authorityId === "string" && record.authorityId.length > 0 ? record.authorityId : null,
  };
}

const sqlState = /^[0-9]{2}[0-9A-Z]{3}$/;

function postgresCode(error: unknown, depth = 0): string | undefined {
  if (depth > 6 || typeof error !== "object" || error === null) return undefined;
  const record = error as Record<string, unknown>;
  if (typeof record.originalCode === "string" && sqlState.test(record.originalCode)) return record.originalCode;
  if (typeof record.code === "string" && sqlState.test(record.code)) return record.code;
  for (const key of ["cause", "meta", "driverAdapterError"]) {
    if (key in record) {
      const found = postgresCode(record[key], depth + 1);
      if (found) return found;
    }
  }
  return undefined;
}
