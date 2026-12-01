/** Public surface of the tenancy module. Other modules import only this file. */

export const TENANCY_MODULE = "tenancy" as const;

export {
  homeScopedRoles,
  scopeTypes,
  staffRoles,
  tenantWideRoles,
  userStatuses,
  type ScopeType,
  type StaffRole,
  type UserStatus,
} from "./roles";

export {
  closeRequestContext,
  withRequestContext,
  type RequestContext,
  type RequestDb,
} from "./request-context";

export { AccessDeniedError, assertAccess } from "./access";
export type { AccessActor, AccessTarget } from "@inkfish/shared";
export { SessionGuard } from "./session-guard";

export { currentAccount, listHomes } from "./homes";
export type { AccountView, HomeList, HomeSummary } from "./homes";

export { ensureUserForImport, invitePerson, listAlertablePeople, listDirectory } from "./directory";
export type {
  AlertablePerson,
  Directory,
  DirectoryPerson,
  InviteInput,
  InviteResult,
} from "./directory";

export { applySyntheticSeed, syntheticIds, syntheticOrganisation } from "./synthetic-seed";
export { readAiEnabled } from "./ai-settings";
