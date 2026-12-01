import { isMvpRole, MVP_ROLES, type MvpRole } from "@inkfish/shared";

/** MVP roles from docs 04 §2. The database check constraint repeats this list. */
export const staffRoles = MVP_ROLES;

export type StaffRole = MvpRole;

export const scopeTypes = ["tenant", "home", "authority"] as const;

export type ScopeType = (typeof scopeTypes)[number];

export const userStatuses = ["invited", "active", "disabled"] as const;

export type UserStatus = (typeof userStatuses)[number];

/** Roles that can see every home and user in their own tenant. */
export const tenantWideRoles = ["responsible_individual", "tenant_admin"] as const;

/** Roles limited to the homes in the session. */
export const homeScopedRoles = ["residential_support_worker", "shift_lead", "registered_manager"] as const;

export function isStaffRole(value: string): value is StaffRole {
  return isMvpRole(value);
}
