/** Public surface of the workforce module. Other modules import only this file. */

export const WORKFORCE_MODULE = "workforce" as const;

// T-040–T-043. FR-WF-1. Workforce schema, staff, supervision, rota and leave.
export {
  completeTask,
  createTask,
  hasOpenTaskForOwner,
  listTasksAndAlerts,
  TaskValidationError,
} from "./tasks";
export type {
  AlertRow,
  SaveTaskInput,
  StaffTaskRow,
  TaskPriority,
  TaskStatus,
  TasksList,
} from "./tasks";

export { getStaffMember, listStaff } from "./staff";
export type {
  StaffExpiringItem,
  StaffList,
  StaffListRow,
  StaffProfile,
  StaffQualification,
  StaffSupervisionSummary,
} from "./staff";

export {
  createSupervision,
  getSupervision,
  listSupervisionBoard,
  SupervisionValidationError,
  updateSupervisionNotes,
} from "./supervision";
export type {
  SaveSupervisionInput,
  SupervisionBoard,
  SupervisionNotes,
  SupervisionRecord,
  SupervisionScheduleRow,
  UpdateSupervisionNotesInput,
} from "./supervision";

export {
  createLeaveRequest,
  createShift,
  decideLeaveRequest,
  importRotaCsv,
  listRotaBoard,
  RotaValidationError,
} from "./rota";
export type {
  CreateLeaveInput,
  CreateShiftInput,
  LeaveRow,
  RotaBoard,
  RotaImportReport,
  RotaShiftRow,
} from "./rota";

// T-054. FR-LMS-6 / FR-WF-2. DECISION-13.
export {
  attachQualificationEvidence,
  defaultQualificationTimescales,
  listQualifications,
  listQualificationTimescales,
  openQualificationEvidence,
  QualificationValidationError,
  recordExternalQualification,
  updateQualificationTimescale,
} from "./qualifications";
export type {
  QualificationRecord,
  QualificationTimescale,
  RecordQualificationInput,
} from "./qualifications";
