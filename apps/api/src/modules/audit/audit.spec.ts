import "reflect-metadata";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Reflector } from "@nestjs/core";
import type { ExecutionContext } from "@nestjs/common";
import { Client } from "pg";
import { lastValueFrom, of } from "rxjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRequestContext, withRequestContext, type RequestContext, type RequestDb } from "../tenancy/public";
import {
  AuditActorMissingError,
  AuditEventInvalidError,
  AuditInterceptor,
  Audited,
  recordAudit,
  type AuditRequest,
} from "./public";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");
const secretNote = "synthetic-note-not-for-the-log";

const ids = {
  tenant: "00000000-0000-4000-8000-000000000401",
  ri: "00000000-0000-4000-8000-000000000402",
  manager: "00000000-0000-4000-8000-000000000403",
  worker: "00000000-0000-4000-8000-000000000404",
  north: "00000000-0000-4000-8000-000000000405",
  south: "00000000-0000-4000-8000-000000000406",
};

const ri: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.ri,
  role: "responsible_individual",
  homeIds: [],
  authorityId: null,
};

const manager: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.manager,
  role: "registered_manager",
  homeIds: [ids.north],
  authorityId: null,
};

const worker: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.worker,
  role: "residential_support_worker",
  homeIds: [ids.north],
  authorityId: null,
};

class ReadHome {
  @Audited({ action: "read", objectType: "home", idParam: "homeId", homeParam: "homeId" })
  read(): { note: string } {
    return { note: secretNote };
  }
}

class Plain {
  plain(): { ok: true } {
    return { ok: true };
  }
}

describe("audit event shape", () => {
  it("rejects an object type that could carry a name", async () => {
    const db = {
      $executeRaw: () => Promise.reject(new Error("inserted")),
    } as unknown as RequestDb;
    await expect(
      recordAudit(db, ri, {
        actorType: "user",
        action: "read",
        objectType: "not a type",
        objectId: ids.north,
        homeId: ids.north,
        authorityId: null,
        clientId: null,
        ip: null,
        requestId: null,
      }),
    ).rejects.toBeInstanceOf(AuditEventInvalidError);
  });
});

describe("audit log", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;
  const interceptor = new AuditInterceptor(new Reflector());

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
    await owner.query("DELETE FROM audit_event WHERE tenant_id = $1", [ids.tenant]);
    await owner.query("DELETE FROM tenant WHERE id = $1", [ids.tenant]);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Audit Tenant', 'starter')", [
      ids.tenant,
    ]);
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await owner.query("DELETE FROM audit_event WHERE tenant_id = $1", [ids.tenant]);
    await owner.query("DELETE FROM tenant WHERE id = $1", [ids.tenant]);
    await owner.end();
  });

  it("records a read and leaves the response out of the audit row", async () => {
    const request: AuditRequest = {
      auditContext: ri,
      params: { homeId: ids.north },
      ip: "203.0.113.8",
      clientId: "local-client",
      requestId: "req-1",
      actorType: "user",
    };
    const body = await lastValueFrom(
      interceptor.intercept(asContext(ReadHome.prototype.read, request), {
        handle: () => of({ note: secretNote }),
      }),
    );
    expect(body).toEqual({ note: secretNote });

    const stored = await withRequestContext(ri, async (db) => {
      return db.$queryRaw<Array<Record<string, string | null>>>`
        SELECT action, object_type, object_id::text, home_id::text, host(ip) AS ip, client_id, request_id
        FROM audit_event
        WHERE object_id = ${ids.north}::uuid
          AND actor_id = ${ids.ri}::uuid
      `;
    });
    expect(stored).toEqual([
      {
        action: "read",
        object_type: "home",
        object_id: ids.north,
        home_id: ids.north,
        ip: "203.0.113.8",
        client_id: "local-client",
        request_id: "req-1",
      },
    ]);
    expect(JSON.stringify(stored)).not.toContain(secretNote);
  });

  it("does not audit a handler that has not opted in", async () => {
    await lastValueFrom(
      interceptor.intercept(asContext(Plain.prototype.plain), {
        handle: () => of({ ok: true }),
      }),
    );
    const rows = await withRequestContext(ri, (db) => {
      return db.$queryRaw<Array<{ count: number }>>`
        SELECT count(*)::int AS count FROM audit_event WHERE object_type = 'plain'
      `;
    });
    expect(rows[0]?.count).toBe(0);
  });

  it("refuses a marked handler when the actor is missing", () => {
    let called = false;
    expect(() =>
      interceptor.intercept(asContext(ReadHome.prototype.read), {
        handle: () => {
          called = true;
          return of({ note: secretNote });
        },
      }),
    ).toThrow(AuditActorMissingError);
    expect(called).toBe(false);
  });

  it("hides a support worker's event from that worker and shows it to the responsible individual", async () => {
    await withRequestContext(worker, (db) =>
      recordAudit(db, worker, {
        actorType: "user",
        action: "write",
        objectType: "care_record",
        objectId: ids.north,
        homeId: ids.north,
        authorityId: null,
        clientId: null,
        ip: null,
        requestId: null,
      }),
    );
    const own = await withRequestContext(worker, (db) => {
      return db.$queryRaw<Array<{ id: string }>>`SELECT id FROM audit_event`;
    });
    const overseen = await withRequestContext(ri, (db) => {
      return db.$queryRaw<Array<{ object_type: string }>>`
        SELECT object_type FROM audit_event WHERE actor_id = ${ids.worker}::uuid
      `;
    });
    expect(own).toEqual([]);
    expect(overseen).toEqual([{ object_type: "care_record" }]);
  });

  it("shows a registered manager the audit for their home only", async () => {
    await withRequestContext(ri, (db) =>
      recordAudit(db, ri, {
        actorType: "user",
        action: "read",
        objectType: "home",
        objectId: ids.south,
        homeId: ids.south,
        authorityId: null,
        clientId: null,
        ip: null,
        requestId: null,
      }),
    );
    const visible = await withRequestContext(manager, (db) => {
      return db.$queryRaw<Array<{ home_id: string }>>`
        SELECT home_id::text FROM audit_event WHERE object_type = 'home' ORDER BY home_id
      `;
    });
    expect(visible.map((row) => row.home_id)).toEqual([ids.north]);
  });

  it("rejects update and delete from the application role", async () => {
    await withRequestContext(ri, async (db) => {
      await expectDenied(() => db.$executeRaw`UPDATE audit_event SET action = 'write'`);
    });
    await withRequestContext(ri, async (db) => {
      await expectDenied(() => db.$executeRaw`DELETE FROM audit_event`);
    });
  });
});

function asContext(handler: object, request: AuditRequest = {}): ExecutionContext {
  return {
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
}

async function expectDenied(run: () => Promise<unknown>) {
  let thrown: unknown;
  try {
    await run();
  } catch (error) {
    thrown = error;
  }
  expect(postgresCode(thrown)).toBe("42501");
}

const sqlState = /^[0-9]{2}[0-9A-Z]{3}$/;

function postgresCode(error: unknown, depth = 0): string | undefined {
  if (depth > 6 || typeof error !== "object" || error === null) return undefined;
  const record = error as Record<string, unknown>;
  if (typeof record.originalCode === "string" && sqlState.test(record.originalCode)) return record.originalCode;
  if (typeof record.code === "string" && sqlState.test(record.code)) return record.code;
  for (const key of ["cause", "meta", "driverAdapterError"]) {
    if (key in record) {
      const found = postgresCode(record[key], depth + 1);
      if (found) return found;
    }
  }
  return undefined;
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
