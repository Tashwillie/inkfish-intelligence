import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { CoursesController } from "./courses.controller";
import { LearningController } from "./learning.controller";

@Module({
  controllers: [LearningController, CoursesController],
  providers: [SessionGuard],
})
export class LearningModule {}
