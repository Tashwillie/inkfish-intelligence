import "reflect-metadata";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRequestContext, withRequestContext, type RequestContext } from "../tenancy/public";
import { approveEvidencePack, createEvidencePack, PackValidationError, shareEvidencePack } from "./packs";

const apiRoot = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../.."), "apps", "api");
const opaque = Buffer.from("opaque-fixture-not-plaintext");

const ids = {
  tenant: "00000000-0000-4000-8000-000000000d91",
  home: "00000000-0000-4000-8000-000000000d92",
  otherHome: "00000000-0000-4000-8000-000000000d93",
  user: "00000000-0000-4000-8000-000000000d94",
  child: "00000000-0000-4000-8000-000000000d95",
  otherChild: "00000000-0000-4000-8000-000000000d96",
  record: "00000000-0000-4000-8000-000000000d97",
  authority: "00000000-0000-4000-8000-000000000d98",
};

const manager: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.user,
  role: "registered_manager",
  homeIds: [ids.home],
  authorityId: null,
};

describe("evidence packs", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(requiredEnv("DATABASE_URL")).password);
    const quoted = await owner.query<{ literal: string }>("SELECT quote_literal($1::text) AS literal", [password]);
    const literal = quoted.rows[0]?.literal;
    if (!literal) throw new Error("Could not prepare the application role.");
    await owner.query("SELECT pg_advisory_lock(481061)");
    try {
      await owner.query(`
        DO $$ BEGIN
          CREATE ROLE inkfish_app LOGIN PASSWORD ${literal} NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
      `);
      await owner.query("GRANT CONNECT ON DATABASE inkfish TO inkfish_app");
      await owner.query("GRANT USAGE ON SCHEMA public TO inkfish_app");
      execSync("pnpm exec prisma migrate deploy", {
        cwd: apiRoot,
        env: { ...process.env, DATABASE_MIGRATION_URL: migrationUrl },
        stdio: "pipe",
      });
    } finally {
      await owner.query("SELECT pg_advisory_unlock(481061)");
    }
    await clear(owner);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Pack Org', 'starter')", [
      ids.tenant,
    ]);
    await owner.query(
      "INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $3, 'Pack House', 2), ($2, $3, 'Other House', 2)",
      [ids.home, ids.otherHome, ids.tenant],
    );
    await owner.query(
      "INSERT INTO app_user (id, tenant_id, email, name, status) VALUES ($1, $2, 'rm.packs@example.test', 'Morgan Manager', 'active')",
      [ids.user, ids.tenant],
    );
    await owner.query(
      "INSERT INTO authority (id, tenant_id, name, la_code) VALUES ($1, $2, 'Pack Council', 'P01')",
      [ids.authority, ids.tenant],
    );
    for (const [child, home] of [
      [ids.child, ids.home],
      [ids.otherChild, ids.otherHome],
    ] as const) {
      await owner.query(
        `INSERT INTO child (
          id, tenant_id, home_id, pseudonymous_id,
          legal_name_enc, legal_name_blind, preferred_name_enc, preferred_name_blind,
          dob_enc, dob_blind, legal_status, admitted_at
        ) VALUES ($1, $2, $3, $4, $5, $5, $5, $5, $5, $5, 'looked_after', now())`,
        [child, ids.tenant, home, `YP-${child.slice(-4)}`, opaque],
      );
    }
    await owner.query(
      `INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, signed_at, signed_by, current_version
      ) VALUES ($1, $2, $3, $4, $5, 'daily_log', 'signed', now(), now(), $5, 1)`,
      [ids.record, ids.tenant, ids.child, ids.home, ids.user],
    );
  }, 120_000);

  afterAll(async () => {
    await clear(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("approves a draft of record ids and only then shares it", async () => {
    const draft = await withRequestContext(manager, (db) =>
      createEvidencePack(db, manager, {
        childId: ids.child,
        periodStart: "2026-06-01",
        periodEnd: "2026-11-30",
        recordIds: [ids.record],
      }),
    );
    expect(draft.status).toBe("draft");
    expect(draft.recordIds).toEqual([ids.record]);
    await expect(
      withRequestContext(manager, (db) => shareEvidencePack(db, manager, draft.id, ids.authority)),
    ).rejects.toBeInstanceOf(PackValidationError);
    const approved = await withRequestContext(manager, (db) => approveEvidencePack(db, manager, draft.id));
    expect(approved.status).toBe("approved");
    const shared = await withRequestContext(manager, (db) => shareEvidencePack(db, manager, draft.id, ids.authority));
    expect(shared.sharedWithAuthorityId).toBe(ids.authority);
  });

  it("does not build a pack for a child outside the home", async () => {
    await expect(
      withRequestContext(manager, (db) =>
        createEvidencePack(db, manager, {
          childId: ids.otherChild,
          periodStart: "2026-06-01",
          periodEnd: "2026-11-30",
          recordIds: [ids.record],
        }),
      ),
    ).rejects.toThrow();
  });
});

async function clear(owner: Client) {
  await owner.query("DELETE FROM outbox_event WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM commissioner_request WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM evidence_pack WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM care_record WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM child WHERE tenant_id = $1", [ids.tenant]);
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
