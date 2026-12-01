import "reflect-metadata";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import type { AuditRequest } from "../audit/public";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccessDeniedError } from "./access";
import { AccountController } from "./account.controller";
import { currentAccount, listHomes } from "./homes";
import { closeRequestContext, withRequestContext, type RequestContext, type RequestDb } from "./request-context";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-000000000601",
  north: "00000000-0000-4000-8000-000000000602",
  south: "00000000-0000-4000-8000-000000000603",
  tenantB: "00000000-0000-4000-8000-000000000604",
  other: "00000000-0000-4000-8000-000000000605",
  manager: "00000000-0000-4000-8000-000000000606",
  ri: "00000000-0000-4000-8000-000000000607",
  otherManager: "00000000-0000-4000-8000-000000000608",
  commissioner: "00000000-0000-4000-8000-000000000609",
};

const manager: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.manager,
  role: "registered_manager",
  homeIds: [ids.north],
  authorityId: null,
};

const ri: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.ri,
  role: "responsible_individual",
  homeIds: [],
  authorityId: null,
};

const otherManager: RequestContext = {
  tenantId: ids.tenantB,
  userId: ids.otherManager,
  role: "registered_manager",
  homeIds: [ids.other],
  authorityId: null,
};

const commissioner: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.commissioner,
  role: "commissioner",
  homeIds: [],
  authorityId: ids.north,
};

describe("home list checks", () => {
  it("refuses a commissioner before it reads", async () => {
    const db = {
      $queryRaw: () => Promise.reject(new Error("read")),
    } as unknown as RequestDb;
    await expect(listHomes(db, commissioner)).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe("home list", () => {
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
    await clearTenants(owner);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'North Organisation', 'starter')", [
      ids.tenantA,
    ]);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Other Organisation', 'starter')", [
      ids.tenantB,
    ]);
    await owner.query("INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'North House', 2)", [
      ids.north,
      ids.tenantA,
    ]);
    await owner.query("INSERT INTO home (id, tenant_id, name, ofsted_urn, capacity) VALUES ($1, $2, 'South House', '9990001', 1)", [
      ids.south,
      ids.tenantA,
    ]);
    await owner.query("INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'Other House', 2)", [
      ids.other,
      ids.tenantB,
    ]);
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await clearTenants(owner);
    await owner.end();
  });

  it("shows a registered manager only their homes and the responsible individual every home", async () => {
    const own = await withRequestContext(manager, (db) => listHomes(db, manager));
    expect(own.tenantName).toBe("North Organisation");
    expect(own.homes.map((home) => home.name)).toEqual(["North House"]);
    expect(own.homes[0]?.ofstedUrn).toBeNull();
    expect(own.homes[0]?.statementRecorded).toBe(false);

    const wide = await withRequestContext(ri, (db) => listHomes(db, ri));
    expect(wide.homes.map((home) => home.name)).toEqual(["North House", "South House"]);
    expect(wide.homes[1]?.ofstedUrn).toBe("9990001");

    const elsewhere = await withRequestContext(otherManager, (db) => listHomes(db, otherManager));
    expect(elsewhere.homes.map((home) => home.name)).toEqual(["Other House"]);
  });

  it("records a manager's home read against that home", async () => {
    const request: AuditRequest = { auditContext: manager, actorType: "user" };
    const list = await new AccountController().homes(request);
    expect(list.homes.map((home) => home.name)).toEqual(["North House"]);
    const stored = await withRequestContext(manager, (db) => {
      return db.$queryRaw<Array<{ object_id: string; home_id: string }>>`
        SELECT object_id::text, home_id::text
        FROM audit_event
        WHERE actor_id = ${ids.manager}::uuid AND object_type = 'home'
      `;
    });
    expect(stored).toEqual([{ object_id: ids.north, home_id: ids.north }]);
  });

  it("returns the signed-in account without another organisation's homes", async () => {
    const account = await withRequestContext(manager, (db) => currentAccount(db, manager));
    expect(account.name).toBeNull();
    expect(account.mfaEnrolled).toBeNull();
    expect(account.homes.map((home) => home.name)).toEqual(["North House"]);
  });
});

async function clearTenants(owner: Client) {
  await owner.query("DELETE FROM audit_event WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
  await owner.query("DELETE FROM home WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
  await owner.query("DELETE FROM tenant WHERE id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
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
