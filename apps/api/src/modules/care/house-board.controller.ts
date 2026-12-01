import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Req,
  UseGuards,
} from "@nestjs/common";
import { recordAudit, type AuditRequest } from "../audit/public";
import { AccessDeniedError, SessionGuard, withRequestContext } from "../tenancy/public";
import { getHouseBoard } from "./house-board";

@Controller("homes")
@UseGuards(SessionGuard)
export class HouseBoardController {
  // T-034. NFR-9 / S4.
  @Get(":homeId/board")
  async board(@Req() request: AuditRequest, @Param("homeId") homeId: string) {
    const actor = request.auditContext;
    if (!actor) throw new ForbiddenException();
    try {
      return await withRequestContext(actor, async (db) => {
        const board = await getHouseBoard(db, actor, homeId);
        await recordAudit(db, actor, {
          actorType: "user",
          action: "read",
          objectType: "home",
          objectId: board.homeId,
          homeId: board.homeId,
          authorityId: null,
          clientId: null,
          ip: null,
          requestId: null,
        });
        return board;
      });
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }
}
