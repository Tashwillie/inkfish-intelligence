import { Body, Controller, Get, Headers, Post, Req, UseGuards } from "@nestjs/common";
import { recordAudit, type AuditRequest } from "../audit/public";
import { authenticateBearer } from "../integration/public";
import { AccessDeniedError, SessionGuard, withRequestContext, type RequestContext } from "../tenancy/public";
import { addMcpAllow, callMcpTool, listMcpAllow, MCP_TOOLS } from "./mcp";

@Controller("mcp")
export class McpController {
  @Get("tools")
  tools() {
    return { tools: MCP_TOOLS, allowList: "empty-until-a-tenant-adds-a-client" };
  }

  @Post()
  async call(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const tool = typeof record.tool === "string" ? record.tool : "";
    const clientKey = typeof record.clientKey === "string" ? record.clientKey : "";
    const input = record.input && typeof record.input === "object" ? stringInput(record.input as Record<string, unknown>) : {};
    const caller = await withRequestContext(systemContext(), (db) => authenticateBearer(db, authorization ?? ""));
    return withRequestContext(caller.context, async (db) => {
      const allowed = await db.$queryRaw<Array<{ client_key: string }>>`
        SELECT client_key FROM mcp_allow
      `;
      const result = await callMcpTool(db, caller.context, allowed.map((row) => row.client_key), clientKey, tool, input);
      await recordAudit(db, caller.context, {
        actorType: "mcp",
        action: "read",
        objectType: "mcp_tool",
        objectId: caller.clientId,
        homeId: null,
        authorityId: null,
        clientId: caller.clientId,
        ip: null,
        requestId: null,
      });
      return { tool, result };
    });
  }
}

@Controller("mcp/allow")
@UseGuards(SessionGuard)
export class McpAllowController {
  @Get()
  async list(@Req() request: AuditRequest) {
    const actor = request.auditContext;
    if (!actor) throw new AccessDeniedError();
    return withRequestContext(actor, async (db) => ({ clients: await listMcpAllow(db, actor) }));
  }

  @Post()
  async add(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = request.auditContext;
    if (!actor) throw new AccessDeniedError();
    const clientKey = body && typeof body === "object" && typeof (body as { clientKey?: unknown }).clientKey === "string"
      ? (body as { clientKey: string }).clientKey
      : "";
    await withRequestContext(actor, (db) => addMcpAllow(db, actor, clientKey));
    return { added: true };
  }
}

function stringInput(input: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string") out[key] = value.slice(0, 500);
  }
  return out;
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
