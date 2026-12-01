/** Public surface of the MCP module. Other modules import only this file. */
export const MCP_MODULE = "mcp" as const;

export { callMcpTool, mcpAllowed, MCP_TOOLS } from "./mcp";
export type { McpTool } from "./mcp";
