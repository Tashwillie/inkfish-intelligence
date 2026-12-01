import {
  Controller,
  ForbiddenException,
  Get,
  Header,
  NotFoundException,
  Param,
  Req,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { recordAudit, type AuditRequest } from "../audit/public";
import { AccessDeniedError, SessionGuard, withRequestContext } from "../tenancy/public";
import { buildRecordPdf, getRecordForPdf } from "./record-pdf";

@Controller("records")
@UseGuards(SessionGuard)
export class RecordPdfController {
  // T-033. FR-REC-10.
  @Get(":recordId/pdf")
  @Header("Cache-Control", "no-store")
  async pdf(
    @Req() request: AuditRequest,
    @Param("recordId") recordId: string,
  ): Promise<StreamableFile> {
    const actor = request.auditContext;
    if (!actor) throw new ForbiddenException();
    try {
      const file = await withRequestContext(actor, async (db) => {
        const source = await getRecordForPdf(db, actor, recordId);
        const buffer = await buildRecordPdf(source);
        await recordAudit(db, actor, {
          actorType: "user",
          action: "read",
          objectType: "care_record",
          objectId: source.id,
          homeId: source.homeId,
          authorityId: null,
          clientId: null,
          ip: null,
          requestId: null,
        });
        return { buffer, filename: source.filename };
      });
      return new StreamableFile(file.buffer, {
        type: "application/pdf",
        disposition: `attachment; filename="${safeFilename(file.filename)}"`,
      });
    } catch (error) {
      if (error instanceof AccessDeniedError) throw new NotFoundException();
      throw error;
    }
  }
}

function safeFilename(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_");
}
