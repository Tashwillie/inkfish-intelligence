import { Module } from "@nestjs/common";
import { AccountController } from "./account.controller";
import { SessionGuard } from "./session-guard";
import { UsersController } from "./users.controller";

@Module({
  controllers: [UsersController, AccountController],
  providers: [SessionGuard],
})
export class TenancyModule {}
