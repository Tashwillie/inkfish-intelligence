import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { RotaController } from "./rota.controller";
import { StaffController } from "./staff.controller";
import { SupervisionController } from "./supervision.controller";
import { TasksController } from "./tasks.controller";

@Module({
  controllers: [TasksController, StaffController, SupervisionController, RotaController],
  providers: [SessionGuard],
})
export class WorkforceModule {}
