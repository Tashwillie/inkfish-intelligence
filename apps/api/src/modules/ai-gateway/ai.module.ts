import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { AiDraftsController } from "./ai.controller";

@Module({
  controllers: [AiDraftsController],
  providers: [SessionGuard],
})
export class AiModule {}
