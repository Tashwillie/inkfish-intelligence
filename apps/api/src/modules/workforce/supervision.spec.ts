import "reflect-metadata";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccessDeniedError } from "../tenancy/public";
import { closeRequestContext, withRequestContext, type RequestContext, type RequestDb } from "../tenancy/public";
import {
  createSupervision,
  getSupervision,
  listSupervisionBoard,
  SupervisionValidationError,
  updateSupervisionNotes,
} from "./supervision";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-000000000b01",
  north: "00000000-0000-4000-8000-000000000b02",
  manager: "00000000-0000-4000-8000-000000000b03",
  worker: "00000000-0000-4000-8000-000000000b04",
  staffManager: "00000000-0000-4000-8000-000000000b05",
  staffWorker: "00000000-0000-4000-8000-000000000b06",
  assignmentManager: "00000000-0000-4000-8000-000000000b07",
  assignmentWorker: "00000000-0000-4000-8000-000000000b08",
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

describe("supervision checks", () => {
  it("refuses a support worker before it reads", async () => {
    const db = {
      $queryRaw: () => Promise.reject(new Error("read")),
    } as unknown as RequestDb;
    await expect(listSupervisionBoard(db, supportWorker)).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe("supervision board and notes", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(requiredEnv("DATABASE_URL")).password);
    const quoted = await owner.query<{ literal: string }>("SELECT quote_literal($1::text) AS literal", [password]);
    const literal = quoted.rows[0]?.literal;
    if (!literal) throw new Error("Could not prepare the application role.");
    await owner.query("SELECT pg_advisory_lock(481042)");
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
      await owner.query("SELECT pg_advisory_unlock(481042)");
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
        ($1, $3, 'morgan.manager@example.test', 'Morgan Manager', 'active'),
        ($2, $3, 'rowan.worker@example.test', 'Rowan Worker', 'active')`,
      [ids.manager, ids.worker, ids.tenantA],
    );
    await owner.query(
      `INSERT INTO role_assignment (
        id, tenant_id, user_id, role, scope_type, scope_id, valid_from
      ) VALUES
        ($1, $3, $4, 'registered_manager', 'home', $6, '2024-01-01T00:00:00.000Z'),
        ($2, $3, $5, 'residential_support_worker', 'home', $6, '2024-01-01T00:00:00.000Z')`,
      [
        ids.assignmentManager,
        ids.assignmentWorker,
        ids.tenantA,
        ids.manager,
        ids.worker,
        ids.north,
      ],
    );
    await owner.query(
      `INSERT INTO staff_member (
        id, tenant_id, user_id, role, home_ids, start_date, dbs_issue_date, dbs_update_service, created_by
      ) VALUES
        ($1, $3, $4, 'registered_manager', ARRAY[$6::uuid], '2023-03-01', '2025-06-01', true, $4),
        ($2, $3, $5, 'residential_support_worker', ARRAY[$6::uuid], '2025-01-06', '2025-06-01', false, $4)`,
      [ids.staffManager, ids.staffWorker, ids.tenantA, ids.manager, ids.worker, ids.north],
    );
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await clearFixture(owner);
    await owner.end();
  });

  it("books supervision and stores notes encrypted", async () => {
    const created = await withRequestContext(manager, (db) =>
      createSupervision(db, manager, {
        staffId: ids.staffWorker,
        supervisorId: ids.staffManager,
        nextDue: "2026-12-10",
        heldAt: "2026-11-19T15:00:00.000Z",
        notes: {
          wellbeing: "Settling into the rota.",
          practice: "Clear key work notes.",
          safeguarding: "No new concerns.",
          learning: "Diploma unit due.",
          actions: "Book next session.",
        },
      }),
    );
    expect(created.staffName).toBe("Rowan Worker");
    expect(created.notes?.wellbeing).toBe("Settling into the rota.");

    const stored = await owner.query<{ notes_enc: Buffer | null }>(
      "SELECT notes_enc FROM supervision WHERE id = $1",
      [created.id],
    );
    const enc = stored.rows[0]?.notes_enc;
    expect(enc).toBeTruthy();
    expect(Buffer.from(enc!).includes(Buffer.from("Settling into the rota.", "utf8"))).toBe(false);

    const board = await withRequestContext(manager, (db) => listSupervisionBoard(db, manager));
    expect(board.schedule.some((row) => row.staffName === "Rowan Worker")).toBe(true);
    expect(board.figures.staffCovered).toBeGreaterThanOrEqual(1);

    const updated = await withRequestContext(manager, (db) =>
      updateSupervisionNotes(db, manager, created.id, {
        notes: { actions: "Shadow a LAC review." },
      }),
    );
    expect(updated.notes?.actions).toBe("Shadow a LAC review.");
    expect(updated.notes?.wellbeing).toBe("Settling into the rota.");

    const detail = await withRequestContext(manager, (db) => getSupervision(db, manager, created.id));
    expect(detail.hasNotes).toBe(true);
    expect(JSON.stringify(detail)).not.toContain("notes_enc");
  });

  it("rejects self-supervision", async () => {
    await expect(
      withRequestContext(manager, (db) =>
        createSupervision(db, manager, {
          staffId: ids.staffManager,
          supervisorId: ids.staffManager,
          nextDue: "2026-12-01",
        }),
      ),
    ).rejects.toBeInstanceOf(SupervisionValidationError);
  });
});

async function clearFixture(owner: Client) {
  await owner.query("DELETE FROM supervision WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM staff_member WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM role_assignment WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM tenant_data_key WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM audit_event WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM home WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM app_user WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM tenant WHERE id = $1", [ids.tenantA]);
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
