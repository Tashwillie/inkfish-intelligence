import "reflect-metadata";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ExecutionContext } from "@nestjs/common";
import { sealSession } from "@inkfish/shared";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccessDeniedError } from "./access";
import { invitePerson, listDirectory } from "./directory";
import { closeRequestContext, withRequestContext, type RequestContext, type RequestDb } from "./request-context";
import { SessionGuard, type DirectoryRequest } from "./session-guard";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-000000000501",
  adminA: "00000000-0000-4000-8000-000000000502",
  tenantB: "00000000-0000-4000-8000-000000000503",
  adminB: "00000000-0000-4000-8000-000000000504",
  manager: "00000000-0000-4000-8000-000000000505",
};

const adminA: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.adminA,
  role: "tenant_admin",
  homeIds: [],
  authorityId: null,
};

const adminB: RequestContext = {
  tenantId: ids.tenantB,
  userId: ids.adminB,
  role: "tenant_admin",
  homeIds: [],
  authorityId: null,
};

const manager: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.manager,
  role: "registered_manager",
  homeIds: [],
  authorityId: null,
};

describe("directory checks", () => {
  it("rejects a short name before it writes", async () => {
    const db = failingDb();
    const result = await invitePerson(db, adminA, {
      name: "A",
      email: "a@example.test",
      role: "tenant_admin",
      homeId: null,
      authorityId: null,
    });
    expect(result).toEqual({ ok: false, error: "name" });
  });

  it("rejects a home role with no home before it writes", async () => {
    const result = await invitePerson(failingDb(), adminA, {
      name: "Riley Quinn",
      email: "riley.quinn@example.test",
      role: "shift_lead",
      homeId: null,
      authorityId: null,
    });
    expect(result).toEqual({ ok: false, error: "home" });
  });

  it("refuses a registered manager before it writes", async () => {
    await expect(
      invitePerson(failingDb(), manager, {
        name: "Riley Quinn",
        email: "riley.quinn@example.test",
        role: "tenant_admin",
        homeId: null,
        authorityId: null,
      }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe("session guard", () => {
  const guard = new SessionGuard();

  it("rejects a request with no session", () => {
    const request: DirectoryRequest = { headers: {} };
    expect(guard.canActivate(asContext(request))).toBe(false);
  });

  it("accepts a sealed tenant admin and sets the audit actor", () => {
    const sealed = sealSession({
      userId: ids.adminA,
      tenantId: ids.tenantA,
      role: "tenant_admin",
      homeIds: [],
      authorityId: null,
      name: "Jordan Hale",
      email: "jordan.hale@example.test",
      mfa: true,
      exp: Math.floor(Date.now() / 1000) + 60,
    });
    const request: DirectoryRequest = { headers: { authorization: `Bearer ${sealed}` } };
    expect(guard.canActivate(asContext(request))).toBe(true);
    expect(request.auditContext?.role).toBe("tenant_admin");
    expect(request.params?.tenantId).toBe(ids.tenantA);
    expect(request.actorType).toBe("user");
  });
});

describe("user directory", () => {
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
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Directory House A', 'starter')", [
      ids.tenantA,
    ]);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Directory House B', 'starter')", [
      ids.tenantB,
    ]);
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await clearTenants(owner);
    await owner.end();
  });

  it("lets a tenant admin invite and list only their own organisation", async () => {
    const created = await withRequestContext(adminA, (db) =>
      invitePerson(db, adminA, {
        name: "Riley Quinn",
        email: "riley.quinn@example.test",
        role: "tenant_admin",
        homeId: null,
        authorityId: null,
      }),
    );
    expect(created.ok).toBe(true);

    const own = await withRequestContext(adminA, (db) => listDirectory(db, adminA));
    expect(own.tenantName).toBe("Directory House A");
    expect(own.people.map((person) => person.email)).toEqual(["riley.quinn@example.test"]);
    expect(own.people[0]?.status).toBe("invited");
    expect(own.people[0]?.roles).toEqual([{ role: "tenant_admin", scope: "All homes" }]);

    const other = await withRequestContext(adminB, (db) => listDirectory(db, adminB));
    expect(other.tenantName).toBe("Directory House B");
    expect(other.people).toEqual([]);
  });
});

function failingDb(): RequestDb {
  return {
    $executeRaw: () => Promise.reject(new Error("wrote")),
    $queryRaw: () => Promise.reject(new Error("read")),
  } as unknown as RequestDb;
}

function asContext(request: DirectoryRequest): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
}

async function clearTenants(owner: Client) {
  await owner.query("DELETE FROM audit_event WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
  await owner.query("DELETE FROM role_assignment WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
  await owner.query("DELETE FROM app_user WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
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
