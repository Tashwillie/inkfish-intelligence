import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import type { AuditRequest } from "../audit/public";
import { AccessDeniedError, SessionGuard, withRequestContext } from "../tenancy/public";
import { createWebhookSubscription, listWebhookSubscriptions, OUTBOX_EVENTS } from "./outbox";

@Controller("webhooks")
@UseGuards(SessionGuard)
export class WebhooksController {
  @Get()
  async list(@Req() request: AuditRequest) {
    const actor = required(request);
    return withRequestContext(actor, async (db) => ({
      events: OUTBOX_EVENTS,
      subscriptions: await listWebhookSubscriptions(db, actor),
    }));
  }

  @Post()
  async create(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = required(request);
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    try {
      return await withRequestContext(actor, (db) =>
        createWebhookSubscription(db, actor, {
          url: typeof record.url === "string" ? record.url : "",
          events: Array.isArray(record.events) ? record.events.filter((item): item is string => typeof item === "string") : [],
          secret: typeof record.secret === "string" ? record.secret : "",
        }),
      );
    } catch (error) {
      if (error instanceof AccessDeniedError) throw error;
      throw error;
    }
  }
}

function required(request: AuditRequest) {
  if (!request.auditContext) throw new AccessDeniedError();
  return request.auditContext;
}
