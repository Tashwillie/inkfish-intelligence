import { Controller, Get, Req, Res, UseGuards } from "@nestjs/common";
import { AccessDeniedError, SessionGuard, withRequestContext } from "../tenancy/public";
import type { AuditRequest } from "./public";
import { auditCsv, listAudit } from "./viewer";

@Controller("audit")
@UseGuards(SessionGuard)
export class AuditViewerController {
  @Get()
  async list(@Req() request: AuditRequest) {
    const actor = request.auditContext;
    if (!actor) throw new AccessDeniedError();
    return withRequestContext(actor, async (db) => ({ events: await listAudit(db, actor) }));
  }

  @Get("export")
  async export(
    @Req() request: AuditRequest,
    @Res() response: { setHeader: (name: string, value: string) => void; send: (body: string) => void },
  ) {
    const actor = request.auditContext;
    if (!actor) throw new AccessDeniedError();
    const csv = await withRequestContext(actor, async (db) => auditCsv(await listAudit(db, actor, 500)));
    response.setHeader("content-type", "text/csv; charset=utf-8");
    response.setHeader("content-disposition", 'attachment; filename="audit.csv"');
    response.send(csv);
  }
}
