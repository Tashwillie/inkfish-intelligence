import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { EvidencePacksController } from "./evidence.controller";

@Module({
  controllers: [EvidencePacksController],
  providers: [SessionGuard],
})
export class EvidenceModule {}
