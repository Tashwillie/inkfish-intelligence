import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { CommissionerPortalController } from "./commissioner.controller";
import { EvidencePacksController } from "./evidence.controller";

@Module({
  controllers: [EvidencePacksController, CommissionerPortalController],
  providers: [SessionGuard],
})
export class EvidenceModule {}
