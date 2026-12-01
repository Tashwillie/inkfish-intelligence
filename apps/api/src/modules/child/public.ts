/** Public surface of the child module. Other modules import only this file. */

export const CHILD_MODULE = "child" as const;

export {
  blindIndex,
  decryptUtf8,
  encryptSearchable,
  encryptUtf8,
  generateFieldKey,
  masterWrappingKey,
  newTenantKeyMaterial,
  openTenantKeys,
  unwrapKey,
  wrapKey,
} from "./field-crypto";
export type { EncryptedField, TenantFieldKeys } from "./field-crypto";

export { ensureTenantFieldKeys } from "./tenant-keys";

export { getYoungPerson, getYoungPersonSummary, listYoungPeople, recordTypeLabel } from "./young-people";
export type {
  ChronologyEntry,
  YoungPeopleFilter,
  YoungPeopleList,
  YoungPersonRecord,
  YoungPersonSummary,
} from "./young-people";

export { getCarePlans, getRiskAssessment, reviewState } from "./plans";
export type {
  CareDocument,
  CarePlansView,
  CareSection,
  CareTarget,
  MissingStep,
  PlacementDocument,
  PlanDocument,
  PlanType,
  PlanVersion,
  RiskAssessmentView,
  RiskDocument,
  RiskItem,
} from "./plans";
