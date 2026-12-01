/** Public surface of the audit module. Other modules import only this file. */

export const AUDIT_MODULE = "audit" as const;

export {
  AuditActorMissingError,
  AuditInterceptor,
  Audited,
  type AuditMark,
  type AuditRequest,
} from "./interceptor";

export {
  AuditEventInvalidError,
  recordAudit,
  type ActorType,
  type AuditAction,
  type NewAuditEvent,
} from "./record";
