import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { ApiClientsController, ApiV1Controller } from "./api-v1.controller";
import { ImportsController } from "./imports.controller";
import { WebhooksController } from "./webhooks.controller";

@Module({
  controllers: [ImportsController, ApiV1Controller, ApiClientsController, WebhooksController],
  providers: [SessionGuard],
})
export class IntegrationModule {}
