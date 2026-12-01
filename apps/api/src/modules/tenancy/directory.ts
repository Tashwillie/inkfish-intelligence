// FR-ACC-1. The tenant admin's user list. Identifiers and role labels only.

import { randomUUID } from "node:crypto";
import { AccessDeniedError, assertAccess } from "./access";
import { isStaffRole, type StaffRole } from "./roles";
import type { RequestContext, RequestDb } from "./request-context";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const homeRoles = ["residential_support_worker", "shift_lead", "registered_manager"] as const;
const tenantRoles = ["responsible_individual", "tenant_admin"] as const;

export type DirectoryPerson = {
  id: string;
  name: string;
  email: string;
  status: string;
  mfaEnrolled: boolean;
  signIn: "Identity provider" | "Not linked";
  roles: readonly { role: string; scope: string }[];
};

export type DirectoryPlace = { id: string; name: string };

export type Directory = {
  tenantName: string | null;
  people: readonly DirectoryPerson[];
  homes: readonly DirectoryPlace[];
  authorities: readonly DirectoryPlace[];
};

export type InviteInput = {
  name: string;
  email: string;
  role: string;
  homeId: string | null;
  authorityId: string | null;
};

export type InviteResult =
  | { ok: true; id: string }
  | { ok: false; error: "name" | "email" | "role" | "home" | "authority" };

export type AlertablePerson = {
  id: string;
  name: string;
  role: string;
};

/** T-031. FR-REC-9. Named people who can receive a safeguarding flag. */
export async function listAlertablePeople(
  db: RequestDb,
  context: RequestContext,
): Promise<readonly AlertablePerson[]> {
  // T-031. FR-REC-9. Uses inkfish_alertable_people() so home-scoped leads can
  // name the RI without breaking app_user RLS (shared-home visibility only).
  if (
    context.role !== "shift_lead" &&
    context.role !== "registered_manager" &&
    context.role !== "responsible_individual"
  ) {
    throw new AccessDeniedError();
  }
  const rows = await db.$queryRaw<Array<{ id: string; name: string; role: string }>>`
    SELECT id::text, name, role FROM inkfish_alertable_people()
  `;
  return rows.map((row) => ({ id: row.id, name: row.name, role: row.role }));
}

export async function listDirectory(db: RequestDb, context: RequestContext): Promise<Directory> {
  assertAccess(context, { kind: "configuration" });
  const tenant = await db.$queryRaw<Array<{ name: string }>>`SELECT name FROM tenant`;
  const homes = await db.$queryRaw<DirectoryPlace[]>`SELECT id::text, name FROM home ORDER BY name`;
  const authorities = await db.$queryRaw<DirectoryPlace[]>`SELECT id::text, name FROM authority ORDER BY name`;
  const rows = await db.$queryRaw<Array<{
    id: string;
    name: string;
    email: string;
    status: string;
    mfa_enrolled: boolean;
    idp_subject: string | null;
    role: string | null;
    scope_name: string | null;
  }>>`
    SELECT
      u.id::text,
      u.name,
      u.email,
      u.status,
      u.mfa_enrolled,
      u.idp_subject,
      ra.role,
      CASE
        WHEN ra.scope_type = 'home' THEN h.name
        WHEN ra.scope_type = 'authority' THEN a.name
        WHEN ra.scope_type = 'tenant' THEN 'All homes'
        ELSE NULL
      END AS scope_name
    FROM app_user AS u
    LEFT JOIN role_assignment AS ra
      ON ra.user_id = u.id
     AND ra.tenant_id = u.tenant_id
     AND (ra.valid_to IS NULL OR ra.valid_to > now())
    LEFT JOIN home AS h
      ON ra.scope_type = 'home' AND h.id = ra.scope_id
    LEFT JOIN authority AS a
      ON ra.scope_type = 'authority' AND a.id = ra.scope_id
    ORDER BY u.name, ra.role
  `;

  const people = new Map<string, DirectoryPerson>();
  for (const row of rows) {
    const person = people.get(row.id) ?? {
      id: row.id,
      name: row.name,
      email: row.email,
      status: row.status,
      mfaEnrolled: row.mfa_enrolled,
      signIn: row.idp_subject ? "Identity provider" : "Not linked",
      roles: [],
    };
    if (row.role && row.scope_name) {
      person.roles = [...person.roles, { role: row.role, scope: row.scope_name }];
    }
    people.set(row.id, person);
  }

  return {
    tenantName: tenant[0]?.name ?? null,
    people: [...people.values()],
    homes,
    authorities,
  };
}

export async function invitePerson(
  db: RequestDb,
  context: RequestContext,
  input: InviteInput,
): Promise<InviteResult> {
  assertAccess(context, { kind: "configuration" });
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (name.length < 2 || name.length > 80) return { ok: false, error: "name" };
  if (!email.includes("@") || email.length > 200) return { ok: false, error: "email" };
  if (!isStaffRole(input.role)) return { ok: false, error: "role" };

  const scope = await scopeFor(db, context, input.role, input.homeId, input.authorityId);
  if (!scope.ok) return scope;

  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO app_user (id, tenant_id, email, name, status, created_by)
    VALUES (${id}::uuid, ${context.tenantId}::uuid, ${email}, ${name}, 'invited', ${context.userId}::uuid)
  `;
  await db.$executeRaw`
    INSERT INTO role_assignment (id, tenant_id, user_id, role, scope_type, scope_id, valid_from, created_by)
    VALUES (
      ${randomUUID()}::uuid,
      ${context.tenantId}::uuid,
      ${id}::uuid,
      ${input.role},
      ${scope.scopeType},
      ${scope.scopeId}::uuid,
      now(),
      ${context.userId}::uuid
    )
  `;
  return { ok: true, id };
}

/** T-044. Create or reuse a person during CSV staff import (tenant admin or RI only). */
export async function ensureUserForImport(
  db: RequestDb,
  context: RequestContext,
  input: { email: string; name: string; role: string; homeId: string },
): Promise<{ ok: true; userId: string } | { ok: false; error: "role" | "home" | "forbidden" }> {
  if (context.role !== "tenant_admin" && context.role !== "responsible_individual") {
    return { ok: false, error: "forbidden" };
  }
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  if (!isStaffRole(input.role)) return { ok: false, error: "role" };

  const existing = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text FROM app_user WHERE lower(email) = ${email} LIMIT 1
  `;
  if (existing[0]) return { ok: true, userId: existing[0].id };

  const scope = await scopeFor(db, context, input.role, input.homeId, null);
  if (!scope.ok) return { ok: false, error: "home" };

  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO app_user (id, tenant_id, email, name, status, created_by)
    VALUES (${id}::uuid, ${context.tenantId}::uuid, ${email}, ${name}, 'invited', ${context.userId}::uuid)
  `;
  await db.$executeRaw`
    INSERT INTO role_assignment (id, tenant_id, user_id, role, scope_type, scope_id, valid_from, created_by)
    VALUES (
      ${randomUUID()}::uuid,
      ${context.tenantId}::uuid,
      ${id}::uuid,
      ${input.role},
      ${scope.scopeType},
      ${scope.scopeId}::uuid,
      now(),
      ${context.userId}::uuid
    )
  `;
  return { ok: true, userId: id };
}

async function scopeFor(
  db: RequestDb,
  context: RequestContext,
  role: StaffRole,
  homeId: string | null,
  authorityId: string | null,
): Promise<{ ok: true; scopeType: string; scopeId: string } | { ok: false; error: "home" | "authority" }> {
  if ((tenantRoles as readonly string[]).includes(role)) {
    return { ok: true, scopeType: "tenant", scopeId: context.tenantId };
  }
  if (role === "commissioner") {
    if (!authorityId || !uuidPattern.test(authorityId)) return { ok: false, error: "authority" };
    const rows = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id::text FROM authority WHERE id = ${authorityId}::uuid
    `;
    const found = rows[0];
    if (!found) return { ok: false, error: "authority" };
    return { ok: true, scopeType: "authority", scopeId: found.id };
  }
  if (!(homeRoles as readonly string[]).includes(role) || !homeId || !uuidPattern.test(homeId)) {
    return { ok: false, error: "home" };
  }
  const rows = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text FROM home WHERE id = ${homeId}::uuid
  `;
  const found = rows[0];
  if (!found) return { ok: false, error: "home" };
  return { ok: true, scopeType: "home", scopeId: found.id };
}
