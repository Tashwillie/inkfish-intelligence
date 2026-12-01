import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRequestContext, withRequestContext, type RequestContext } from "./public";
import { assertApplicationRoleUrl } from "./request-context";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-0000000000e1",
  tenantB: "00000000-0000-4000-8000-0000000000e2",
  userRi: "00000000-0000-4000-8000-0000000000e3",
  userRm: "00000000-0000-4000-8000-0000000000e4",
  userOther: "00000000-0000-4000-8000-0000000000e5",
  homeNorth: "00000000-0000-4000-8000-0000000000e6",
  homeSouth: "00000000-0000-4000-8000-0000000000e7",
  homeOther: "00000000-0000-4000-8000-0000000000e8",
  temporaryHome: "00000000-0000-4000-8000-0000000000e9",
};

const wideContext: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.userRi,
  role: "responsible_individual",
  homeIds: [],
  authorityId: null,
};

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

describe("request context validation", () => {
  it("rejects a role outside the six staff roles", async () => {
    const context: RequestContext = { ...wideContext, role: "owner" as RequestContext["role"] };
    await expect(withRequestContext(context, async () => undefined)).rejects.toThrow("staff role");
  });

  it("rejects a tenant id that is not a uuid", async () => {
    await expect(
      withRequestContext({ ...wideContext, tenantId: "tenant-a" }, async () => undefined),
    ).rejects.toThrow("tenantId");
  });

  it("refuses the migration role", () => {
    expect(() => assertApplicationRoleUrl(requiredEnv("DATABASE_MIGRATION_URL"))).toThrow(
      "application role",
    );
    expect(() => assertApplicationRoleUrl("not a url")).toThrow("connection string");
  });
});

describe("request context transaction", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(requiredEnv("DATABASE_URL")).password);
    const quoted = await owner.query<{ literal: string }>("SELECT quote_literal($1::text) AS literal", [
      password,
    ]);
    const literal = quoted.rows[0]?.literal;
    if (!literal) throw new Error("Could not prepare the application role.");
    // Serialise role setup when this suite starts beside the isolation suite.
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
    await owner.query("DELETE FROM home WHERE id = ANY($1::uuid[])", [
      [ids.homeNorth, ids.homeSouth, ids.homeOther, ids.temporaryHome],
    ]);
    await owner.query("DELETE FROM app_user WHERE id = ANY($1::uuid[])", [
      [ids.userRi, ids.userRm, ids.userOther],
    ]);
    await owner.query("DELETE FROM tenant WHERE id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query(
      `INSERT INTO tenant (id, tenant_id, name, plan) VALUES
        ($1, $1, 'Wide Tenant', 'starter'),
        ($2, $2, 'Far Tenant', 'starter')`,
      [ids.tenantA, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO app_user (id, tenant_id, email, name, status) VALUES
        ($1, $4, 'riley.wide@example.test', 'Riley Wide', 'active'),
        ($2, $4, 'morgan.lead@example.test', 'Morgan Lead', 'active'),
        ($3, $5, 'jordan.far@example.test', 'Jordan Far', 'active')`,
      [ids.userRi, ids.userRm, ids.userOther, ids.tenantA, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO home (id, tenant_id, name, capacity) VALUES
        ($1, $4, 'North House', 2),
        ($2, $4, 'South House', 2),
        ($3, $5, 'Far House', 2)`,
      [ids.homeNorth, ids.homeSouth, ids.homeOther, ids.tenantA, ids.tenantB],
    );
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await owner.query("DELETE FROM home WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM app_user WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM tenant WHERE id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.end();
  });

  it("sets the session on the application role and hides the other tenant", async () => {
    const homes = await withRequestContext(wideContext, async (db) => {
      const role = await db.$queryRaw<
        Array<{ current_user: string; rolsuper: boolean; rolbypassrls: boolean }>
      >`
        SELECT current_user, rolsuper, rolbypassrls
        FROM pg_roles
        WHERE rolname = current_user
      `;
      expect(role[0]).toEqual({ current_user: "inkfish_app", rolsuper: false, rolbypassrls: false });
      const rows = await db.home.findMany({ select: { id: true }, orderBy: { id: "asc" } });
      return rows.map((row) => row.id);
    });
    expect(homes).toEqual([ids.homeNorth, ids.homeSouth].sort());
  });

  it("limits a registered manager to the homes in the session", async () => {
    const homes = await withRequestContext(
      {
        tenantId: ids.tenantA,
        userId: ids.userRm,
        role: "registered_manager",
        homeIds: [ids.homeNorth, ids.homeOther],
        authorityId: null,
      },
      async (db) => {
        const rows = await db.home.findMany({ select: { id: true }, orderBy: { id: "asc" } });
        return rows.map((row) => row.id);
      },
    );
    expect(homes).toEqual([ids.homeNorth]);
  });

  it("does not keep the previous tenant on the next transaction", async () => {
    await withRequestContext(wideContext, async (db) => {
      const rows = await db.home.findMany({ select: { id: true } });
      expect(rows.map((row) => row.id).sort()).toEqual([ids.homeNorth, ids.homeSouth].sort());
    });
    const farHomes = await withRequestContext(
      {
        tenantId: ids.tenantB,
        userId: ids.userOther,
        role: "responsible_individual",
        homeIds: [],
        authorityId: null,
      },
      async (db) => {
        const rows = await db.home.findMany({ select: { id: true }, orderBy: { id: "asc" } });
        return rows.map((row) => row.id);
      },
    );
    expect(farHomes).toEqual([ids.homeOther]);
  });

  it("rolls the transaction back when the request throws", async () => {
    await expect(
      withRequestContext(wideContext, async (db) => {
        await db.home.create({
          data: {
            id: ids.temporaryHome,
            tenantId: ids.tenantA,
            name: "Temporary House",
            capacity: 1,
          },
        });
        throw new Error("stop");
      }),
    ).rejects.toThrow("stop");
    const remaining = await owner.query("SELECT id FROM home WHERE id = $1", [ids.temporaryHome]);
    expect(remaining.rowCount).toBe(0);
  });
});
