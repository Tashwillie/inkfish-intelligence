import { createHash } from "node:crypto";
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  Post,
  Query,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from "@nestjs/common";
import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import { Catch } from "@nestjs/common";
import { recordAudit, type AuditRequest } from "../audit/public";
import { AccessDeniedError, SessionGuard, withRequestContext, type RequestContext } from "../tenancy/public";
import {
  ApiClientError,
  authenticateBearer,
  consumeRate,
  createApiClient,
  listApiClients,
  listHomesV1,
  matchApiClient,
  saveAccessToken,
  withIdempotency,
} from "./api-v1";

@Catch()
class ProblemFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<{
      status: (code: number) => { type: (value: string) => { json: (body: unknown) => void } };
      setHeader: (name: string, value: string) => void;
    }>();
    const status = error instanceof ApiClientError ? error.status : error instanceof HttpException ? error.getStatus() : 500;
    const detail = error instanceof ApiClientError ? error.message : error instanceof HttpException ? "The request was not accepted." : "Something went wrong.";
    if (status === 429) response.setHeader("Retry-After", "60");
    response.status(status).type("application/problem+json").json({
      type: "about:blank",
      title: detail,
      status,
      detail,
    });
  }
}

@Controller("v1")
@UseFilters(ProblemFilter)
export class ApiV1Controller {
  @Post("oauth/token")
  async token(
    @Body() body: unknown,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Res({ passthrough: true }) response: { status: (code: number) => void },
  ) {
    const record = asRecord(body);
    if (record.grant_type !== "client_credentials" || typeof record.client_id !== "string" || typeof record.client_secret !== "string") {
      throw new ApiClientError("Send client credentials.", 400);
    }
    const caller = await withRequestContext(systemContext(), (db) =>
      matchApiClient(db, { clientKey: record.client_id as string, secret: record.client_secret as string }),
    );
    return withRequestContext(caller.context, async (db) => {
      await consumeRate(db, caller);
      const requestHash = createHash("sha256").update(JSON.stringify({ client: record.client_id })).digest("hex");
      const saved = await withIdempotency(db, caller, idempotencyKey ?? `token-${caller.clientId}-${Date.now()}`, requestHash, async () => ({
        status: 200,
        body: await saveAccessToken(db, caller),
      }));
      response.status(saved.status);
      await recordAudit(db, caller.context, {
        actorType: "api",
        action: "write",
        objectType: "api_client",
        objectId: caller.clientId,
        homeId: null,
        authorityId: null,
        clientId: caller.clientId,
        ip: null,
        requestId: null,
      });
      return saved.body;
    });
  }

  @Get("homes")
  async homes(
    @Headers("authorization") authorization: string | undefined,
    @Query("cursor") cursor?: string,
    @Query("limit") limit?: string,
  ) {
    const caller = await withRequestContext(systemContext(), (db) => authenticateBearer(db, authorization ?? ""));
    return withRequestContext(caller.context, async (db) => {
      await consumeRate(db, caller);
      const page = await listHomesV1(db, caller, cursor ?? null, Number(limit ?? "50"));
      await recordAudit(db, caller.context, {
        actorType: "api",
        action: "read",
        objectType: "home",
        objectId: caller.tenantId,
        homeId: null,
        authorityId: null,
        clientId: caller.clientId,
        ip: null,
        requestId: null,
      });
      return page;
    });
  }
}

@Controller("api-clients")
@UseGuards(SessionGuard)
export class ApiClientsController {
  @Get()
  async list(@Req() request: AuditRequest) {
    const actor = request.auditContext;
    if (!actor) throw new ApiClientError("Sign in again to continue.", 401);
    return withRequestContext(actor, async (db) => ({ clients: await listApiClients(db, actor) }));
  }

  @Post()
  async create(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = request.auditContext;
    if (!actor) throw new ApiClientError("Sign in again to continue.", 401);
    const record = asRecord(body);
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await createApiClient(db, actor, {
          name: typeof record.name === "string" ? record.name : "",
          scopes: Array.isArray(record.scopes) ? record.scopes.filter((item): item is string => typeof item === "string") : [],
        });
        await recordAudit(db, actor, {
          actorType: "user",
          action: "write",
          objectType: "api_client",
          objectId: created.id,
          homeId: null,
          authorityId: null,
          clientId: created.id,
          ip: null,
          requestId: null,
        });
        return created;
      });
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new ApiClientError("You cannot create an API client.", 403);
      throw error;
    }
  }
}

function systemContext(): RequestContext {
  return {
    tenantId: "00000000-0000-4000-8000-000000000000",
    userId: "00000000-0000-4000-8000-000000000000",
    role: "tenant_admin",
    homeIds: [],
    authorityId: null,
  };
}

function asRecord(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object") throw new ApiClientError("Send a JSON body.", 400);
  return body as Record<string, unknown>;
}
