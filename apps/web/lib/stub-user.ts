/** Synthetic local account. Matches the T-018 seed. Not a real person or home. */
export const stubUser = {
  userId: "00000000-0000-4000-8000-000000000201",
  tenantId: "00000000-0000-4000-8000-000000000202",
  role: "registered_manager" as const,
  homeIds: ["00000000-0000-4000-8000-000000000203"],
  authorityId: null,
  name: "Alex Morgan",
  email: "alex.morgan@example.test",
  home: "Example House",
};

/** Synthetic tenant admin for the same seeded organisation. Not a real person. */
export const stubAdmin = {
  userId: "00000000-0000-4000-8000-000000000211",
  tenantId: "00000000-0000-4000-8000-000000000202",
  role: "tenant_admin" as const,
  homeIds: [] as string[],
  authorityId: null,
  name: "Jordan Hale",
  email: "jordan.hale@example.test",
};

/** Synthetic shift lead for the same seeded home. Not a real person. */
export const stubShiftLead = {
  userId: "00000000-0000-4000-8000-000000000707",
  tenantId: "00000000-0000-4000-8000-000000000202",
  role: "shift_lead" as const,
  homeIds: ["00000000-0000-4000-8000-000000000203"],
  authorityId: null,
  name: "Robin Shaw",
  email: "robin.shaw@example.test",
  home: "Example House",
};

export function stubAccount(email: string | undefined) {
  const normalised = email?.trim().toLowerCase();
  if (normalised === stubAdmin.email) return stubAdmin;
  if (normalised === stubShiftLead.email) return stubShiftLead;
  return stubUser;
}
