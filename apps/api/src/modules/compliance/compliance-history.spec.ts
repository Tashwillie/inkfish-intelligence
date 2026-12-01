import "reflect-metadata";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRequestContext, withRequestContext, type RequestContext } from "../tenancy/public";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenant: "00000000-0000-4000-8000-000000000d61",
  home: "00000000-0000-4000-8000-000000000d62",
  user: "00000000-0000-4000-8000-000000000d63",
  pack: "00000000-0000-4000-8000-000000000d64",
  run: "00000000-0000-4000-8000-000000000d65",
  result: "00000000-0000-4000-8000-000000000d66",
};

const reader: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.user,
  role: "responsible_individual",
  homeIds: [],
  authorityId: null,
};

describe("compliance history", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(requiredEnv("DATABASE_URL")).password);
    const quoted = await owner.query<{ literal: string }>(
      "SELECT quote_literal($1::text) AS literal",
      [password],
    );
    const literal = quoted.rows[0]?.literal;
    if (!literal) throw new Error("Could not prepare the application role.");
    await owner.query("SELECT pg_advisory_lock(481051)");
    try {
      await owner.query(`
        DO $$
        BEGIN
          CREATE ROLE inkfish_app LOGIN PASSWORD ${literal} NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
        EXCEPTION
          WHEN duplicate_object THEN NULL;
        END
        $$;
      `);
      await owner.query("GRANT CONNECT ON DATABASE inkfish TO inkfish_app");
      await owner.query("GRANT USAGE ON SCHEMA public TO inkfish_app");
      execSync("pnpm exec prisma migrate deploy", {
        cwd: apiRoot,
        env: { ...process.env, DATABASE_MIGRATION_URL: migrationUrl },
        stdio: "pipe",
      });
    } finally {
      await owner.query("SELECT pg_advisory_unlock(481051)");
    }
    await clear(owner);
    await owner.query(
      "INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Compliance Org', 'starter')",
      [ids.tenant],
    );
    await owner.query(
      "INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'Compliance House', 2)",
      [ids.home, ids.tenant],
    );
    await owner.query(
      "INSERT INTO app_user (id, tenant_id, email, name, status) VALUES ($1, $2, 'ri.compliance@example.test', 'Riley Individual', 'active')",
      [ids.user, ids.tenant],
    );
    await owner.query(
      `INSERT INTO rule_pack_version (id, tenant_id, pack_id, version, created_by)
       VALUES ($1, $2, 'sccif-2015', '0.0.0', $3)`,
      [ids.pack, ids.tenant, ids.user],
    );
    await owner.query(
      `INSERT INTO rule_run (id, tenant_id, pack_version_id, trigger, created_by)
       VALUES ($1, $2, $3, 'nightly', $4)`,
      [ids.run, ids.tenant, ids.pack, ids.user],
    );
    await owner.query(
      `INSERT INTO rule_result (
        id, tenant_id, run_id, rule_code, regulation_reference, scope_type, scope_id, home_id,
        status, explanation, created_by
      ) VALUES ($1, $2, $3, 'QS1-DAILY-LOG', 'CHR-2015-6', 'home', $4, $4, 'green', 'Logs are in date.', $5)`,
      [ids.result, ids.tenant, ids.run, ids.home, ids.user],
    );
  }, 120_000);

  afterAll(async () => {
    await clear(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("keeps rule results append-only for the application role", async () => {
    await expect(
      withRequestContext(
        reader,
        (db) =>
          db.$executeRaw`UPDATE rule_result SET explanation = 'rewritten' WHERE id = ${ids.result}::uuid`,
      ),
    ).rejects.toThrow(/permission denied|cannot execute UPDATE/i);
    await expect(
      withRequestContext(
        reader,
        (db) => db.$executeRaw`DELETE FROM rule_result WHERE id = ${ids.result}::uuid`,
      ),
    ).rejects.toThrow(/permission denied|cannot execute DELETE/i);

    const rows = await withRequestContext(
      reader,
      (db) =>
        db.$queryRaw<Array<{ explanation: string }>>`
        SELECT explanation FROM rule_result WHERE id = ${ids.result}::uuid
      `,
    );
    expect(rows[0]?.explanation).toBe("Logs are in date.");
  });

  it("rejects a home-scoped result whose scope is a different home", async () => {
    await expect(
      owner.query(
        `INSERT INTO rule_result (
          id, tenant_id, run_id, rule_code, regulation_reference, scope_type, scope_id, home_id,
          status, explanation
        ) VALUES (
          '00000000-0000-4000-8000-000000000d67', $1, $2, 'QS1-DAILY-LOG', 'CHR-2015-6',
          'home', '00000000-0000-4000-8000-000000000d68', $3, 'red', 'Wrong home'
        )`,
        [ids.tenant, ids.run, ids.home],
      ),
    ).rejects.toThrow(/rule_result_home_scope/);
  });
});

async function clear(owner: Client) {
  await owner.query("DELETE FROM rule_result WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM rule_run WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM rule_pack_version WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM app_user WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM home WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM tenant WHERE id = $1", [ids.tenant]);
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for integration tests.`);
  return value;
}
