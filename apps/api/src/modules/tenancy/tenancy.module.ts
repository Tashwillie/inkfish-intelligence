import { Module } from "@nestjs/common";
import { AccountController } from "./account.controller";
import { AgreementsController } from "./agreements.controller";
import { AiSettingsController } from "./ai-settings.controller";
import { SessionGuard } from "./session-guard";
import { UsersController } from "./users.controller";

@Module({
  controllers: [UsersController, AccountController, AgreementsController, AiSettingsController],
  providers: [SessionGuard],
})
export class TenancyModule {}
