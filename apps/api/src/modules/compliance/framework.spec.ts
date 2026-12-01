import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRequestContext, withRequestContext, type RequestContext } from "../tenancy/public";
import { FRAMEWORK_CODE, qualityStandardPack } from "./framework-pack";
import { seedFrameworkPack } from "./seed-framework";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenant: "00000000-0000-4000-8000-000000000a01",
  other: "00000000-0000-4000-8000-000000000a02",
  user: "00000000-0000-4000-8000-000000000a03",
};

const reader: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.user,
  role: "registered_manager",
  homeIds: [],
  authorityId: null,
};

describe("framework pack", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(requiredEnv("DATABASE_URL")).password);
    const quoted = await owner.query<{ literal: string }>("SELECT quote_literal($1::text) AS literal", [password]);
    const literal = quoted.rows[0]?.literal;
    if (!literal) throw new Error("Could not prepare the application role.");
    await owner.query("SELECT pg_advisory_lock(481011)");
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
      await owner.query("SELECT pg_advisory_unlock(481011)");
    }
    await clear(owner);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Framework Tenant', 'starter')", [
      ids.tenant,
    ]);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Other Framework', 'starter')", [
      ids.other,
    ]);
    await owner.query(
      "INSERT INTO app_user (id, tenant_id, email, name, status) VALUES ($1, $2, 'fw.manager@example.test', 'Framework Manager', 'active')",
      [ids.user, ids.tenant],
    );
    await seedFrameworkPack(owner, ids.tenant);
    await seedFrameworkPack(owner, ids.other);
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await clear(owner);
    await owner.end();
  });

  it("seeds nine quality standards and their regulation references", async () => {
    const standards = await owner.query<{ code: string; title: string }>(
      `SELECT qs.code, qs.title
       FROM quality_standard AS qs
       JOIN framework AS f ON f.id = qs.framework_id
       WHERE qs.tenant_id = $1 AND f.code = $2
       ORDER BY qs.code`,
      [ids.tenant, FRAMEWORK_CODE],
    );
    expect(standards.rows.map((row) => row.code)).toEqual(qualityStandardPack.map((item) => item.code));
    expect(standards.rows[0]?.title).toBe("Quality and purpose of care");

    const regulations = await owner.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM regulation_ref WHERE tenant_id = $1`,
      [ids.tenant],
    );
    expect(Number(regulations.rows[0]?.count)).toBeGreaterThanOrEqual(15);

    const rules = await owner.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM evidence_rule WHERE tenant_id = $1`,
      [ids.tenant],
    );
    expect(rules.rows[0]?.count).toBe("9");
  });

  it("can be applied twice without duplicating standards", async () => {
    await seedFrameworkPack(owner, ids.tenant);
    const standards = await owner.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM quality_standard WHERE tenant_id = $1`,
      [ids.tenant],
    );
    expect(standards.rows[0]?.count).toBe("9");
  });

  it("lets a manager read their tenant pack and not the other tenant", async () => {
    await withRequestContext(reader, async (db) => {
      const mine = await db.$queryRaw<Array<{ code: string }>>`
        SELECT code FROM quality_standard ORDER BY code
      `;
      expect(mine.map((row) => row.code)).toEqual(qualityStandardPack.map((item) => item.code));
      const frameworks = await db.$queryRaw<Array<{ code: string }>>`SELECT code FROM framework`;
      expect(frameworks).toEqual([{ code: FRAMEWORK_CODE }]);
    });
  });
});

async function clear(owner: Client) {
  const tenants = [ids.tenant, ids.other];
  await owner.query("DELETE FROM evidence_rule WHERE tenant_id = ANY($1::uuid[])", [tenants]);
  await owner.query("DELETE FROM criterion_standard WHERE tenant_id = ANY($1::uuid[])", [tenants]);
  await owner.query("DELETE FROM criterion WHERE tenant_id = ANY($1::uuid[])", [tenants]);
  await owner.query("DELETE FROM evaluation_area WHERE tenant_id = ANY($1::uuid[])", [tenants]);
  await owner.query("DELETE FROM quality_standard WHERE tenant_id = ANY($1::uuid[])", [tenants]);
  await owner.query("DELETE FROM regulation_ref WHERE tenant_id = ANY($1::uuid[])", [tenants]);
  await owner.query("DELETE FROM framework WHERE tenant_id = ANY($1::uuid[])", [tenants]);
  await owner.query("DELETE FROM app_user WHERE tenant_id = ANY($1::uuid[])", [tenants]);
  await owner.query("DELETE FROM tenant WHERE id = ANY($1::uuid[])", [tenants]);
}

function envFromFiles(name: string): string | undefined {
  for (const file of [".env", ".env.example"]) {
    const fullPath = path.join(repoRoot, file);
    if (!existsSync(fullPath)) continue;
    const line = readFileSync(fullPath, "utf8")
      .split(/\r?\n/)
      .find((entry) => entry.startsWith(`${name}=`));
    if (line) return line.slice(name.length + 1).trim();
  }
  return undefined;
}

function requiredEnv(name: string): string {
  const value = process.env[name] ?? envFromFiles(name);
  if (!value) throw new Error(`${name} is not set. Start the local database with compose.yaml.`);
  return value;
}
