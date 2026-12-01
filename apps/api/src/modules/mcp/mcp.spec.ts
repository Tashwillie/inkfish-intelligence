import { describe, expect, it } from "vitest";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { callMcpTool, mcpAllowed, MCP_TOOLS } from "./mcp";

const context: RequestContext = {
  tenantId: "00000000-0000-4000-8000-0000000000aa",
  userId: "00000000-0000-4000-8000-0000000000ab",
  role: "responsible_individual",
  homeIds: [],
  authorityId: null,
};

describe("MCP allow-list", () => {
  it("ships eight tools and stays closed until a client is allowed", async () => {
    expect(MCP_TOOLS).toHaveLength(8);
    expect(mcpAllowed([], "ink_client")).toBe(false);
    await expect(callMcpTool({} as RequestDb, context, [], "ink_client", "draft_daily_log", {})).rejects.toThrow();
    await expect(callMcpTool({} as RequestDb, context, ["ink_client"], "ink_client", "approve_pack", {})).rejects.toThrow();
  });

  it("returns a draft note and does not claim a record was signed", async () => {
    const result = await callMcpTool({} as RequestDb, context, ["ink_client"], "ink_client", "draft_daily_log", {
      notes: "Home from school.",
    });
    expect(result.saved).toBe(false);
    expect(result.note).toContain("Nothing was written");
  });
});
