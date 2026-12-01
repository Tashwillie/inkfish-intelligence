import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { DailyLogsController } from "./daily-logs.controller";
import { HealthEducationController } from "./health-education.controller";
import { IncidentsController } from "./incidents.controller";
import { KeyWorkController } from "./key-work.controller";
import { MedicationController } from "./medication.controller";
import { MissingEpisodesController } from "./missing-episodes.controller";
import { SafeguardingController } from "./safeguarding.controller";
import { HandoverController } from "./handover.controller";
import { RecordPdfController } from "./record-pdf.controller";
import { HouseBoardController } from "./house-board.controller";

@Module({
  controllers: [
    DailyLogsController,
    IncidentsController,
    MissingEpisodesController,
    MedicationController,
    HealthEducationController,
    KeyWorkController,
    SafeguardingController,
    HandoverController,
    RecordPdfController,
    HouseBoardController,
  ],
  providers: [SessionGuard],
})
export class CareModule {}
