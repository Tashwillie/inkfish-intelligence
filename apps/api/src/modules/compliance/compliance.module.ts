import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { ThresholdsController } from "./thresholds.controller";

@Module({
  controllers: [ThresholdsController],
  providers: [SessionGuard],
})
export class ComplianceModule {}
