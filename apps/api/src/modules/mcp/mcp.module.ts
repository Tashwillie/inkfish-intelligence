import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { McpAllowController, McpController } from "./mcp.controller";

@Module({ controllers: [McpController, McpAllowController], providers: [SessionGuard] })
export class McpModule {}
