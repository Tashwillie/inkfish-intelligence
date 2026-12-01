import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { AuditViewerController } from "./viewer.controller";

@Module({
  controllers: [AuditViewerController],
  providers: [SessionGuard],
})
export class AuditModule {}
