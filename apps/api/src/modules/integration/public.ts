/** Public surface of the integration module. Other modules import only this file. */

export const INTEGRATION_MODULE = "integration" as const;

export { authenticateBearer } from "./api-v1";
export { enqueueOutbox, OUTBOX_EVENTS } from "./outbox";
export type { OutboxEventType } from "./outbox";

// T-044. FR-WF-3 / FR-INT-3.
export {
  confirmImport,
  createImport,
  getImport,
  ImportValidationError,
  listImports,
} from "./imports";
export type {
  DataImportDetail,
  DataImportSummary,
  ImportReport,
  ImportReportRow,
  ImportType,
} from "./imports";
