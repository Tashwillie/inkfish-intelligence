import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MVP_ROLES } from "@inkfish/shared";
import { listHomes } from "./homes";
import { closeRequestContext, withRequestContext, type RequestContext } from "./request-context";
import { applySyntheticSeed, syntheticIds, syntheticOrganisation } from "./synthetic-seed";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

describe("synthetic seed", () => {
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
    await applySyntheticSeed(owner);
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await owner.end();
  });

  it("records one tenant, two homes, six roles and two authorities", async () => {
    const tenant = await owner.query<{ name: string }>("SELECT name FROM tenant WHERE id = $1", [
      syntheticIds.tenant,
    ]);
    expect(tenant.rows[0]?.name).toBe("Example Care");

    const homes = await owner.query<{ name: string }>(
      "SELECT name FROM home WHERE tenant_id = $1 ORDER BY name",
      [syntheticIds.tenant],
    );
    expect(homes.rows.map((row) => row.name)).toEqual(["Example House", "Harbour House"]);

    const roles = await owner.query<{ role: string }>(
      "SELECT role FROM role_assignment WHERE tenant_id = $1 ORDER BY role",
      [syntheticIds.tenant],
    );
    expect(roles.rows.map((row) => row.role)).toEqual([...MVP_ROLES].sort());

    const authorities = await owner.query<{ name: string; la_code: string }>(
      "SELECT name, la_code FROM authority WHERE tenant_id = $1 ORDER BY name",
      [syntheticIds.tenant],
    );
    expect(authorities.rows).toEqual([
      { name: "Meridian Council", la_code: "E9901" },
      { name: "Rivermead Council", la_code: "E9902" },
    ]);

    const agreements = await owner.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM data_sharing_agreement WHERE tenant_id = $1",
      [syntheticIds.tenant],
    );
    expect(agreements.rows[0]?.count).toBe("2");
  });

  it("lets the seeded manager read both homes that fall in scope", async () => {
    const manager: RequestContext = {
      tenantId: syntheticIds.tenant,
      userId: syntheticIds.registeredManager,
      role: "registered_manager",
      homeIds: [syntheticIds.exampleHouse],
      authorityId: null,
    };
    const list = await withRequestContext(manager, (db) => listHomes(db, manager));
    expect(list.tenantName).toBe(syntheticOrganisation.name);
    expect(list.homes.map((home) => home.name)).toEqual(["Example House"]);
    expect(list.homes[0]?.managerName).toBe("Alex Morgan");
    expect(list.homes[0]?.statementRecorded).toBe(true);
  });

  it("lets the seeded responsible individual see both homes", async () => {
    const ri: RequestContext = {
      tenantId: syntheticIds.tenant,
      userId: syntheticIds.responsibleIndividual,
      role: "responsible_individual",
      homeIds: [],
      authorityId: null,
    };
    const list = await withRequestContext(ri, (db) => listHomes(db, ri));
    expect(list.homes.map((home) => home.name)).toEqual(["Example House", "Harbour House"]);
  });

  it("can be applied twice without changing the counts", async () => {
    await applySyntheticSeed(owner);
    const people = await owner.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM app_user WHERE tenant_id = $1",
      [syntheticIds.tenant],
    );
    expect(people.rows[0]?.count).toBe(String(syntheticOrganisation.people.length));
  });
});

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
