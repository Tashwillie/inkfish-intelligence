/** Public surface of the care module. Other modules import only this file. */

export const CARE_MODULE = "care" as const;

export {
  isRecordType,
  isStandardCode,
  RECORD_STATUSES,
  RECORD_TYPES,
  STANDARD_CODES,
  type RecordStatus,
  type RecordType,
  type StandardCode,
} from "./record-types";

export { recordSchemas, schemaFor } from "./record-schemas";
export type { JsonSchema, JsonSchemaProperty } from "./record-schemas";

export { assertRecordBody, RecordBodyValidationError, validateBody } from "./validate-body";

export {
  getDailyLog,
  listDailyLogs,
  qualityStandardOptions,
  saveDailyLogDraft,
  signDailyLog,
  submitDailyLog,
} from "./daily-logs";
export type {
  DailyLogDetail,
  DailyLogRow,
  DailyLogsFilter,
  DailyLogsList,
  DayAssemblyEntry,
  SaveDailyLogInput,
} from "./daily-logs";

export {
  acknowledgeNotification,
  getIncident,
  listIncidents,
  recordNotification,
  saveIncidentDraft,
  signIncident,
  submitIncident,
  INCIDENT_RECORD_TYPES,
} from "./incidents";
export type {
  IncidentDetail,
  IncidentNotification,
  IncidentRecordType,
  IncidentRow,
  IncidentsFilter,
  IncidentsList,
  NotificationMethod,
  NotificationRecipient,
  RecordNotificationInput,
  SaveIncidentInput,
} from "./incidents";

export {
  PROTOCOL_STEPS,
  addMissingUpdate,
  completeProtocolStep,
  getMissingEpisode,
  listMissingEpisodes,
  markChildReturned,
  signMissingEpisode,
  startMissingEpisode,
  updatePolicePack,
} from "./missing-episodes";
export type {
  LiveLogEntry,
  MissingEpisodeDetail,
  MissingEpisodeRow,
  MissingFilter,
  ProtocolStepId,
  ProtocolStepView,
  SaveMissingInput,
} from "./missing-episodes";

export {
  administerMedication,
  assertMedicationEnabled,
  getMedicationBoard,
} from "./medication";
export type {
  AdministerInput,
  MarCell,
  MarRow,
  MedicationBoard,
  MedicationOutcome,
  MedicationRow,
} from "./medication";

export {
  HEALTH_EDUCATION_TYPES,
  KEY_WORK_TYPES,
  getHealthEducationNote,
  getKeyWorkNote,
  isCareNoteType,
  labelCareNoteType,
  listHealthEducation,
  listKeyWorkNotes,
  saveHealthEducationDraft,
  saveKeyWorkDraft,
  signHealthEducation,
  signKeyWorkNote,
  submitHealthEducation,
  submitKeyWorkNote,
} from "./care-notes";
export type {
  CareNoteDetail,
  CareNoteRow,
  CareNoteType,
  CareNotesFilter,
  CareNotesList,
  HealthEducationType,
  KeyWorkType,
  SaveCareNoteInput,
} from "./care-notes";

export {
  SAFEGUARDING_TYPES,
  acknowledgeSafeguardingFlag,
  getSafeguarding,
  listSafeguarding,
  raiseSafeguardingFlags,
  saveSafeguardingDraft,
  signSafeguarding,
  submitSafeguarding,
} from "./safeguarding";
export type {
  SafeguardingDetail,
  SafeguardingFlag,
  SafeguardingList,
  SafeguardingRow,
  SafeguardingType,
  SaveSafeguardingInput,
} from "./safeguarding";

export {
  getHandover,
  listHandovers,
  saveHandoverDraft,
  signHandover,
  submitHandover,
} from "./handover";
export type {
  HandoverChecks,
  HandoverDetail,
  HandoverRow,
  SaveHandoverInput,
} from "./handover";

export { getShiftBoard } from "./shift-board";
export type { ShiftBoard, ShiftTimelineItem, ShiftYoungPerson } from "./shift-board";

export { buildRecordPdf, getRecordForPdf } from "./record-pdf";
export type { RecordPdfSource } from "./record-pdf";

export { getHouseBoard } from "./house-board";
export type { HouseBoard } from "./house-board";
