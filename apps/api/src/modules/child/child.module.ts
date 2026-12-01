import { Module } from "@nestjs/common";
import { SessionGuard } from "../tenancy/public";
import { YoungPeopleController } from "./young-people.controller";

@Module({
  controllers: [YoungPeopleController],
  providers: [SessionGuard],
})
export class ChildModule {}
