import "reflect-metadata";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRequestContext, withRequestContext, type RequestContext } from "../tenancy/public";
import { commissionerChildPacks, commissionerOverview, groupPortalChildren } from "./commissioner";
import { createRequest, listRequestThread, replyToRequest } from "./requests";

const apiRoot = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../.."), "apps", "api");
const opaque = Buffer.from("opaque-fixture-not-plaintext");

const ids = {
  tenant: "00000000-0000-4000-8000-000000000da1",
  home: "00000000-0000-4000-8000-000000000da2",
  user: "00000000-0000-4000-8000-000000000da3",
  commissioner: "00000000-0000-4000-8000-000000000da4",
  child: "00000000-0000-4000-8000-000000000da5",
  otherChild: "00000000-0000-4000-8000-000000000da6",
  authority: "00000000-0000-4000-8000-000000000da7",
  otherAuthority: "00000000-0000-4000-8000-000000000da8",
  agreement: "00000000-0000-4000-8000-000000000da9",
  placement: "00000000-0000-4000-8000-000000000daa",
  pack: "00000000-0000-4000-8000-000000000dab",
  draft: "00000000-0000-4000-8000-000000000dac",
  record: "00000000-0000-4000-8000-000000000dad",
};

const commissioner: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.commissioner,
  role: "commissioner",
  homeIds: [],
  authorityId: ids.authority,
};

const manager: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.user,
  role: "registered_manager",
  homeIds: [ids.home],
  authorityId: null,
};

describe("portal grouping", () => {
  it("keeps packs with the matching child", () => {
    const grouped = groupPortalChildren(
      [{ id: ids.child, reference: "YP-1" }],
      [{ id: ids.pack, childId: ids.child, periodStart: "2026-06-01", periodEnd: "2026-11-30", recordIds: [ids.record] }],
    );
    expect(grouped).toEqual([
      {
        childId: ids.child,
        reference: "YP-1",
        packs: [{ id: ids.pack, periodStart: "2026-06-01", periodEnd: "2026-11-30", recordIds: [ids.record] }],
      },
    ]);
  });
});

describe("commissioner portal", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(requiredEnv("DATABASE_URL")).password);
    const quoted = await owner.query<{ literal: string }>("SELECT quote_literal($1::text) AS literal", [password]);
    const literal = quoted.rows[0]?.literal;
    if (!literal) throw new Error("Could not prepare the application role.");
    await owner.query("SELECT pg_advisory_lock(481071)");
    try {
      execSync("pnpm exec prisma migrate deploy", {
        cwd: apiRoot,
        env: { ...process.env, DATABASE_MIGRATION_URL: migrationUrl },
        stdio: "pipe",
      });
    } finally {
      await owner.query("SELECT pg_advisory_unlock(481071)");
    }
    await clear(owner);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Portal Org', 'starter')", [
      ids.tenant,
    ]);
    await owner.query("INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'Portal House', 2)", [
      ids.home,
      ids.tenant,
    ]);
    await owner.query(
      `INSERT INTO app_user (id, tenant_id, email, name, status) VALUES
        ($1, $3, 'ri.portal@example.test', 'Riley Portal', 'active'),
        ($2, $3, 'comm.portal@example.test', 'Casey Portal', 'active')`,
      [ids.user, ids.commissioner, ids.tenant],
    );
    await owner.query(
      `INSERT INTO authority (id, tenant_id, name, la_code) VALUES
        ($1, $3, 'Portal Council', 'C01'),
        ($2, $3, 'Other Council', 'C02')`,
      [ids.authority, ids.otherAuthority, ids.tenant],
    );
    await owner.query(
      "INSERT INTO data_sharing_agreement (id, tenant_id, authority_id, signed_at) VALUES ($1, $2, $3, now())",
      [ids.agreement, ids.tenant, ids.authority],
    );
    for (const [child, ref] of [
      [ids.child, "YP-PORTAL"],
      [ids.otherChild, "YP-OTHER"],
    ] as const) {
      await owner.query(
        `INSERT INTO child (
          id, tenant_id, home_id, pseudonymous_id,
          legal_name_enc, legal_name_blind, preferred_name_enc, preferred_name_blind,
          dob_enc, dob_blind, legal_status, admitted_at
        ) VALUES ($1, $2, $3, $4, $5, $5, $5, $5, $5, $5, 'looked_after', now())`,
        [child, ids.tenant, ids.home, ref, opaque],
      );
    }
    await owner.query(
      `INSERT INTO placement (id, tenant_id, child_id, authority_id, started_at) VALUES ($1, $2, $3, $4, now())`,
      [ids.placement, ids.tenant, ids.child, ids.authority],
    );
    await owner.query(
      `INSERT INTO evidence_pack (
        id, tenant_id, child_id, period_start, period_end, contents, status, approved_by, approved_at, shared_with_authority_id, created_by
      ) VALUES
        ($1, $3, $4, '2026-06-01', '2026-11-30', $5::jsonb, 'approved', $6, now(), $7, $6),
        ($2, $3, $4, '2026-06-01', '2026-11-30', '[]'::jsonb, 'draft', NULL, NULL, NULL, $7)`,
      [
        ids.pack,
        ids.draft,
        ids.tenant,
        ids.child,
        JSON.stringify({ records: [ids.record] }),
        ids.user,
        ids.authority,
      ],
    );
  }, 120_000);

  afterAll(async () => {
    await clear(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("shows the placed child and the approved pack only", async () => {
    const overview = await withRequestContext(commissioner, (db) => commissionerOverview(db, commissioner));
    expect(overview.map((child) => child.childId)).toEqual([ids.child]);
    expect(overview[0]?.packs.map((pack) => pack.id)).toEqual([ids.pack]);
    expect(overview[0]?.reference).toBe("YP-PORTAL");
    const detail = await withRequestContext(commissioner, (db) => commissionerChildPacks(db, commissioner, ids.child));
    expect(detail.packs[0]?.recordIds).toEqual([ids.record]);
    await expect(
      withRequestContext(commissioner, (db) => commissionerChildPacks(db, commissioner, ids.otherChild)),
    ).rejects.toThrow();
  });

  it("lets the commissioner ask and the manager reply on the shared pack", async () => {
    const asked = await withRequestContext(commissioner, (db) =>
      createRequest(db, commissioner, { evidencePackId: ids.pack, message: "Please confirm this is the agreed set." }),
    );
    expect(asked.kind).toBe("request");
    const reply = await withRequestContext(manager, (db) =>
      replyToRequest(db, manager, { evidencePackId: ids.pack, message: "The pack is the agreed set." }),
    );
    expect(reply.kind).toBe("response");
    const thread = await withRequestContext(commissioner, (db) => listRequestThread(db, commissioner));
    expect(thread.map((item) => item.kind)).toEqual(["request", "response"]);
  });
});

async function clear(owner: Client) {
  await owner.query("DELETE FROM commissioner_request WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM evidence_pack WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM placement WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM child WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM data_sharing_agreement WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM authority WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM app_user WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM home WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM tenant WHERE id = $1", [ids.tenant]);
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for integration tests.`);
  return value;
}
