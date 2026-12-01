import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { CoursesController } from "./courses.controller";
import { LearningController } from "./learning.controller";
import { TrainingController } from "./training.controller";

@Module({
  controllers: [LearningController, CoursesController, TrainingController],
  providers: [SessionGuard],
})
export class LearningModule {}
