import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { ImportsController } from "./imports.controller";

@Module({
  controllers: [ImportsController],
  providers: [SessionGuard],
})
export class IntegrationModule {}
