import "reflect-metadata";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccessDeniedError } from "../tenancy/public";
import { closeRequestContext, withRequestContext, type RequestContext, type RequestDb } from "../tenancy/public";
import { getStaffMember, listStaff } from "./staff";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-000000000a01",
  tenantB: "00000000-0000-4000-8000-000000000a02",
  north: "00000000-0000-4000-8000-000000000a03",
  other: "00000000-0000-4000-8000-000000000a04",
  manager: "00000000-0000-4000-8000-000000000a05",
  worker: "00000000-0000-4000-8000-000000000a06",
  otherManager: "00000000-0000-4000-8000-000000000a07",
  staffManager: "00000000-0000-4000-8000-000000000a08",
  staffWorker: "00000000-0000-4000-8000-000000000a09",
  staffOther: "00000000-0000-4000-8000-000000000a0a",
  qualWorker: "00000000-0000-4000-8000-000000000a0b",
  supervisionWorker: "00000000-0000-4000-8000-000000000a0c",
  assignmentManager: "00000000-0000-4000-8000-000000000a0d",
  assignmentWorker: "00000000-0000-4000-8000-000000000a0e",
  assignmentOther: "00000000-0000-4000-8000-000000000a0f",
};

const manager: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.manager,
  role: "registered_manager",
  homeIds: [ids.north],
  authorityId: null,
};

const supportWorker: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.worker,
  role: "residential_support_worker",
  homeIds: [ids.north],
  authorityId: null,
};

const otherManager: RequestContext = {
  tenantId: ids.tenantB,
  userId: ids.otherManager,
  role: "registered_manager",
  homeIds: [ids.other],
  authorityId: null,
};

describe("staff list checks", () => {
  it("refuses a support worker before it reads", async () => {
    const db = {
      $queryRaw: () => Promise.reject(new Error("read")),
    } as unknown as RequestDb;
    await expect(listStaff(db, supportWorker)).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(getStaffMember(db, supportWorker, ids.staffWorker)).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe("staff list and profile", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(requiredEnv("DATABASE_URL")).password);
    const quoted = await owner.query<{ literal: string }>("SELECT quote_literal($1::text) AS literal", [password]);
    const literal = quoted.rows[0]?.literal;
    if (!literal) throw new Error("Could not prepare the application role.");
    await owner.query("SELECT pg_advisory_lock(481041)");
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
      await owner.query("SELECT pg_advisory_unlock(481041)");
    }
    await clearFixture(owner);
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
    await owner.query("INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'Other House', 2)", [
      ids.other,
      ids.tenantB,
    ]);
    await owner.query(
      `INSERT INTO app_user (id, tenant_id, email, name, status) VALUES
        ($1, $4, 'morgan.manager@example.test', 'Morgan Manager', 'active'),
        ($2, $4, 'rowan.worker@example.test', 'Rowan Worker', 'active'),
        ($3, $5, 'other.manager@example.test', 'Other Manager', 'active')`,
      [ids.manager, ids.worker, ids.otherManager, ids.tenantA, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO role_assignment (
        id, tenant_id, user_id, role, scope_type, scope_id, valid_from
      ) VALUES
        ($1, $4, $5, 'registered_manager', 'home', $7, '2024-01-01T00:00:00.000Z'),
        ($2, $4, $6, 'residential_support_worker', 'home', $7, '2024-01-01T00:00:00.000Z'),
        ($3, $8, $9, 'registered_manager', 'home', $10, '2024-01-01T00:00:00.000Z')`,
      [
        ids.assignmentManager,
        ids.assignmentWorker,
        ids.assignmentOther,
        ids.tenantA,
        ids.manager,
        ids.worker,
        ids.north,
        ids.tenantB,
        ids.otherManager,
        ids.other,
      ],
    );
    await owner.query(
      `INSERT INTO staff_member (
        id, tenant_id, user_id, role, home_ids, start_date, dbs_issue_date, dbs_update_service, created_by
      ) VALUES
        ($1, $4, $5, 'registered_manager', ARRAY[$7::uuid], '2023-03-01', '2025-06-01', true, $5),
        ($2, $4, $6, 'residential_support_worker', ARRAY[$7::uuid], '2025-01-06', '2025-06-01', false, $5),
        ($3, $8, $9, 'registered_manager', ARRAY[$10::uuid], '2022-01-01', '2025-06-01', true, $9)`,
      [
        ids.staffManager,
        ids.staffWorker,
        ids.staffOther,
        ids.tenantA,
        ids.manager,
        ids.worker,
        ids.north,
        ids.tenantB,
        ids.otherManager,
        ids.other,
      ],
    );
    await owner.query(
      `INSERT INTO qualification (id, tenant_id, staff_id, type, status, due_by, created_by)
       VALUES ($1, $2, $3, 'L3', 'in_progress', '2026-12-15', $4)`,
      [ids.qualWorker, ids.tenantA, ids.staffWorker, ids.manager],
    );
    await owner.query(
      `INSERT INTO supervision (id, tenant_id, staff_id, supervisor_id, held_at, next_due, created_by)
       VALUES ($1, $2, $3, $4, '2026-11-19T15:00:00.000Z', '2026-12-10', $5)`,
      [ids.supervisionWorker, ids.tenantA, ids.staffWorker, ids.staffManager, ids.manager],
    );
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await clearFixture(owner);
    await owner.end();
  });

  it("lists staff for a manager with live DBS and qualification labels, not training %", async () => {
    const list = await withRequestContext(manager, (db) => listStaff(db, manager));
    expect(list.people.map((person) => person.name)).toEqual(["Morgan Manager", "Rowan Worker"]);
    expect(list.people.find((person) => person.name === "Morgan Manager")?.dbsLabel).toBe("Update service");
    expect(list.people.find((person) => person.name === "Rowan Worker")?.qualificationSummary).toBe("Enrolled");
    expect(list.figures.inPost).toBe(2);
    expect(list.figures.level3OrAbove).toBe(0);
    expect(JSON.stringify(list)).not.toContain("%");
    expect(JSON.stringify(list)).not.toContain("Other Manager");
  });

  it("returns a staff profile with qualifications and supervision", async () => {
    const profile = await withRequestContext(manager, (db) => getStaffMember(db, manager, ids.staffWorker));
    expect(profile.name).toBe("Rowan Worker");
    expect(profile.qualifications).toHaveLength(1);
    expect(profile.qualifications[0]?.type).toBe("L3");
    expect(profile.supervisions[0]?.supervisorName).toBe("Morgan Manager");
    expect(profile.dbsLabel).toBe("Checked");
  });

  it("keeps another organisation's staff out of the list", async () => {
    const list = await withRequestContext(otherManager, (db) => listStaff(db, otherManager));
    expect(list.people.map((person) => person.name)).toEqual(["Other Manager"]);
  });
});

async function clearFixture(owner: Client) {
  await owner.query("DELETE FROM supervision WHERE id = $1 OR tenant_id = ANY($2::uuid[])", [
    ids.supervisionWorker,
    [ids.tenantA, ids.tenantB],
  ]);
  await owner.query("DELETE FROM qualification WHERE id = $1 OR tenant_id = ANY($2::uuid[])", [
    ids.qualWorker,
    [ids.tenantA, ids.tenantB],
  ]);
  await owner.query("DELETE FROM staff_member WHERE id = ANY($1::uuid[]) OR tenant_id = ANY($2::uuid[])", [
    [ids.staffManager, ids.staffWorker, ids.staffOther],
    [ids.tenantA, ids.tenantB],
  ]);
  await owner.query("DELETE FROM role_assignment WHERE tenant_id = ANY($1::uuid[])", [
    [ids.tenantA, ids.tenantB],
  ]);
  await owner.query("DELETE FROM audit_event WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
  await owner.query("DELETE FROM home WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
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
