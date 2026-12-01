// FR-ACC-3. Homes a person can see, and the signed-in account. No readiness scores.

import { AccessDeniedError } from "./access";
import type { RequestContext, RequestDb } from "./request-context";

export type HomeSummary = {
  id: string;
  name: string;
  ofstedUrn: string | null;
  capacity: number;
  managerName: string | null;
  statementRecorded: boolean;
};

export type HomeList = {
  tenantName: string | null;
  homes: readonly HomeSummary[];
};

export type AccountView = {
  tenantName: string | null;
  name: string | null;
  email: string | null;
  mfaEnrolled: boolean | null;
  homes: readonly { id: string; name: string }[];
};

export async function listHomes(db: RequestDb, context: RequestContext): Promise<HomeList> {
  if (context.role === "commissioner") throw new AccessDeniedError();
  const tenant = await db.$queryRaw<Array<{ name: string }>>`SELECT name FROM tenant`;
  const homes = await db.$queryRaw<HomeSummary[]>`
    SELECT
      h.id::text,
      h.name,
      h.ofsted_urn AS "ofstedUrn",
      h.capacity,
      u.name AS "managerName",
      (h.statement_of_purpose_doc IS NOT NULL) AS "statementRecorded"
    FROM home AS h
    LEFT JOIN app_user AS u ON u.id = h.rm_user_id
    ORDER BY h.name
  `;
  return { tenantName: tenant[0]?.name ?? null, homes };
}

export async function currentAccount(db: RequestDb, context: RequestContext): Promise<AccountView> {
  const tenant = await db.$queryRaw<Array<{ name: string }>>`SELECT name FROM tenant`;
  const people = await db.$queryRaw<Array<{ name: string; email: string; mfa_enrolled: boolean }>>`
    SELECT name, email, mfa_enrolled
    FROM app_user
    WHERE id = ${context.userId}::uuid
  `;
  const homes = await db.$queryRaw<Array<{ id: string; name: string }>>`
    SELECT id::text, name FROM home ORDER BY name
  `;
  const person = people[0];
  return {
    tenantName: tenant[0]?.name ?? null,
    name: person?.name ?? null,
    email: person?.email ?? null,
    mfaEnrolled: person ? person.mfa_enrolled : null,
    homes,
  };
}
