import { Body, Controller, Get, Put, Req, UseGuards } from "@nestjs/common";
import type { AuditRequest } from "../audit/public";
import { AccessDeniedError, SessionGuard, withRequestContext } from "./public";
import { getAiEnabled, setAiEnabled } from "./ai-settings";

@Controller("settings/ai")
@UseGuards(SessionGuard)
export class AiSettingsController {
  @Get()
  async get(@Req() request: AuditRequest) {
    const actor = request.auditContext;
    if (!actor) throw new AccessDeniedError();
    return withRequestContext(actor, async (db) => ({ aiEnabled: await getAiEnabled(db, actor), bedrock: false }));
  }

  @Put()
  async put(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = request.auditContext;
    if (!actor) throw new AccessDeniedError();
    const enabled = Boolean(body && typeof body === "object" && (body as { aiEnabled?: unknown }).aiEnabled === true);
    return withRequestContext(actor, async (db) => ({ aiEnabled: await setAiEnabled(db, actor, enabled), bedrock: false }));
  }
}
