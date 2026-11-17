export const MVP_ROLES = [
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
  "commissioner",
  "tenant_admin",
] as const;

export type MvpRole = (typeof MVP_ROLES)[number];

export function isMvpRole(value: string): value is MvpRole {
  return (MVP_ROLES as readonly string[]).includes(value);
}
