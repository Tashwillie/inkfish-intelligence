import "reflect-metadata";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccessDeniedError, closeRequestContext, withRequestContext, type RequestContext, type RequestDb } from "../tenancy/public";
import {
  confirmImport,
  createImport,
  ImportValidationError,
  listImports,
} from "./imports";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-000000000d01",
  north: "00000000-0000-4000-8000-000000000d02",
  manager: "00000000-0000-4000-8000-000000000d03",
  admin: "00000000-0000-4000-8000-000000000d04",
  worker: "00000000-0000-4000-8000-000000000d05",
  staffManager: "00000000-0000-4000-8000-000000000d06",
  staffWorker: "00000000-0000-4000-8000-000000000d07",
  assignmentManager: "00000000-0000-4000-8000-000000000d08",
  assignmentAdmin: "00000000-0000-4000-8000-000000000d09",
};

const manager: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.manager,
  role: "registered_manager",
  homeIds: [ids.north],
  authorityId: null,
};

const admin: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.admin,
  role: "tenant_admin",
  homeIds: [],
  authorityId: null,
};

const supportWorker: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.worker,
  role: "residential_support_worker",
  homeIds: [ids.north],
  authorityId: null,
};

describe("import access checks", () => {
  it("refuses a support worker before it reads", async () => {
    const db = {
      $queryRaw: () => Promise.reject(new Error("read")),
    } as unknown as RequestDb;
    await expect(listImports(db, supportWorker)).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe("csv import validate and confirm", () => {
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
    await owner.query("SELECT pg_advisory_lock(481044)");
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
      await owner.query("SELECT pg_advisory_unlock(481044)");
    }
    await clearFixture(owner);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'North Organisation', 'starter')", [
      ids.tenantA,
    ]);
    await owner.query("INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'North House', 2)", [
      ids.north,
      ids.tenantA,
    ]);
    await owner.query(
      `INSERT INTO app_user (id, tenant_id, email, name, status) VALUES
        ($1, $4, 'morgan.manager@example.test', 'Morgan Manager', 'active'),
        ($2, $4, 'ada.admin@example.test', 'Ada Admin', 'active'),
        ($3, $4, 'wes.worker@example.test', 'Wes Worker', 'active')`,
      [ids.manager, ids.admin, ids.worker, ids.tenantA],
    );
    await owner.query(
      `INSERT INTO role_assignment (id, tenant_id, user_id, role, scope_type, scope_id, valid_from, created_by) VALUES
        ($1, $3, $4, 'registered_manager', 'home', $5, now(), $4),
        ($2, $3, $6, 'tenant_admin', 'tenant', $3, now(), $6)`,
      [ids.assignmentManager, ids.assignmentAdmin, ids.tenantA, ids.manager, ids.north, ids.admin],
    );
    await owner.query(
      `INSERT INTO staff_member (
        id, tenant_id, user_id, role, home_ids, start_date, dbs_issue_date, dbs_update_service, created_by
      ) VALUES
        ($1, $3, $4, 'registered_manager', ARRAY[$5::uuid], '2024-01-01', '2025-06-01', true, $4),
        ($2, $3, $6, 'residential_support_worker', ARRAY[$5::uuid], '2024-02-01', '2025-06-01', true, $4)`,
      [ids.staffManager, ids.staffWorker, ids.tenantA, ids.manager, ids.north, ids.worker],
    );
  }, 120_000);

  afterAll(async () => {
    await clearFixture(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("stages a staff CSV and writes only after confirm", async () => {
    const csv = [
      "email,first_name,last_name,role,home,start_date,leave_date,dbs_issue_date,dbs_update_service,qualifications,external_id",
      "pat.new@example.test,Pat,New,residential_support_worker,North House,2025-01-10,,,y,L3,",
    ].join("\n");

    // New users need tenant-wide RLS (tenant admin or RI).
    const created = await withRequestContext(admin, async (db) =>
      createImport(db, admin, { type: "staff", csv, fileName: "staff.csv" }),
    );
    expect(created.status).toBe("validated");
    expect(created.report.accepted).toBe(1);
    expect(created.canConfirm).toBe(true);

    const before = await owner.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM app_user WHERE email = 'pat.new@example.test'",
    );
    expect(before.rows[0]?.count).toBe("0");

    const confirmed = await withRequestContext(admin, async (db) => confirmImport(db, admin, created.id));
    expect(confirmed.status).toBe("confirmed");

    const after = await owner.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM app_user WHERE email = 'pat.new@example.test'",
    );
    expect(after.rows[0]?.count).toBe("1");
  });

  it("rejects invalid rows without writing", async () => {
    const csv = [
      "email,first_name,last_name,role,home,start_date",
      "bad@example.test,Bad,Row,unknown_role,North House,2025-01-10",
    ].join("\n");
    const created = await withRequestContext(manager, async (db) =>
      createImport(db, manager, { type: "staff", csv }),
    );
    expect(created.status).toBe("invalid");
    expect(created.canConfirm).toBe(false);
    await expect(
      withRequestContext(manager, async (db) => confirmImport(db, manager, created.id)),
    ).rejects.toBeInstanceOf(ImportValidationError);
  });

  it("blocks tenant admin from children imports", async () => {
    const csv = [
      "preferred_name,legal_name,dob,home,legal_status,admitted_at,authority,pseudonymous_id",
      "Alex,Alex Example,2012-04-01,North House,section_20,2025-01-01,,YP-1",
    ].join("\n");
    await expect(
      withRequestContext(admin, async (db) => createImport(db, admin, { type: "children", csv })),
    ).rejects.toBeInstanceOf(ImportValidationError);
  });
});

async function clearFixture(owner: Client) {
  await owner.query("DELETE FROM data_import WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM qualification WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM staff_member WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM role_assignment WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM app_user WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM home WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM tenant WHERE id = $1", [ids.tenantA]);
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for integration tests.`);
  return value;
}
