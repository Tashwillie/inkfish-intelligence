import "reflect-metadata";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { zipSync, strToU8 } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccessDeniedError, closeRequestContext, withRequestContext, type RequestContext, type RequestDb } from "../tenancy/public";
import { createAssignment, dispatchLearningReminders, listAssignments } from "./assignments";
import { listMyLearning, startOrResumeAttempt } from "./attempts";
import { createCourse, uploadCoursePackage } from "./courses";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-000000001001",
  north: "00000000-0000-4000-8000-000000001002",
  manager: "00000000-0000-4000-8000-000000001003",
  worker: "00000000-0000-4000-8000-000000001004",
  assignmentManager: "00000000-0000-4000-8000-000000001005",
  assignmentWorker: "00000000-0000-4000-8000-000000001006",
  staffMember: "00000000-0000-4000-8000-000000001007",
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

describe("assignment access", () => {
  it("refuses a support worker before it reads assignments", async () => {
    const db = {
      $queryRaw: () => Promise.reject(new Error("read")),
    } as unknown as RequestDb;
    await expect(listAssignments(db, supportWorker)).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe("course assignments and reminders", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;
  let courseId = "";

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(requiredEnv("DATABASE_URL")).password);
    const quoted = await owner.query<{ literal: string }>("SELECT quote_literal($1::text) AS literal", [
      password,
    ]);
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
    await clearFixture(owner);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Assign Org', 'starter')", [
      ids.tenantA,
    ]);
    await owner.query("INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'Assign House', 2)", [
      ids.north,
      ids.tenantA,
    ]);
    await owner.query(
      `INSERT INTO app_user (id, tenant_id, email, name, status) VALUES
        ($1, $3, 'morgan.assign@example.test', 'Morgan Manager', 'active'),
        ($2, $3, 'wes.assign@example.test', 'Wes Worker', 'active')`,
      [ids.manager, ids.worker, ids.tenantA],
    );
    await owner.query(
      `INSERT INTO role_assignment (id, tenant_id, user_id, role, scope_type, scope_id, valid_from, created_by)
       VALUES
         ($1, $3, $4, 'registered_manager', 'home', $5, now(), $4),
         ($2, $3, $6, 'residential_support_worker', 'home', $5, now(), $4)`,
      [ids.assignmentManager, ids.assignmentWorker, ids.tenantA, ids.manager, ids.north, ids.worker],
    );
    await owner.query(
      `INSERT INTO staff_member (id, tenant_id, user_id, role, home_ids, start_date, created_by)
       VALUES ($1, $2, $3, 'residential_support_worker', ARRAY[$4]::uuid[], '2026-01-01', $5)`,
      [ids.staffMember, ids.tenantA, ids.worker, ids.north, ids.manager],
    );

    const course = await withRequestContext(manager, async (db) =>
      createCourse(db, manager, {
        title: "Fire safety refresher",
        category: "fire_safety",
        mandatoryForRoles: ["residential_support_worker"],
        refresherMonths: 12,
        status: "active",
      }),
    );
    courseId = course.id;
    const xml = `<?xml version="1.0"?>
      <manifest identifier="MANIFEST-FIRE" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
        xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2">
        <metadata><schemaversion>1.2</schemaversion></metadata>
        <organizations><organization identifier="ORG1"><title>Fire</title></organization></organizations>
        <resources>
          <resource identifier="RES1" type="webcontent" adlcp:scormtype="sco" href="index.html" />
        </resources>
      </manifest>`;
    const zip = zipSync({
      "imsmanifest.xml": strToU8(xml),
      "index.html": strToU8("<html><body>fire</body></html>"),
    });
    await withRequestContext(manager, async (db) =>
      uploadCoursePackage(db, manager, courseId, { zip, fileName: "fire.zip" }),
    );
  }, 120_000);

  afterAll(async () => {
    await clearFixture(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("assigns by role using the refresher interval and queues reminders", async () => {
    const created = await withRequestContext(manager, async (db) =>
      createAssignment(db, manager, {
        courseId,
        assigneeType: "role",
        assigneeRole: "residential_support_worker",
        reason: "Mandatory set",
      }),
    );
    expect(created.assigneeType).toBe("role");
    expect(created.dueAt).toBeTruthy();
    const due = new Date(created.dueAt ?? 0).getTime();
    expect(due).toBeGreaterThan(Date.now() + 300 * 24 * 60 * 60 * 1000);

    const reminders = await owner.query<{ channel: string }>(
      "SELECT channel FROM learning_reminder WHERE assignment_id = $1",
      [created.id],
    );
    expect(reminders.rows.map((row) => row.channel).sort()).toEqual(["email", "in_app"]);

    const board = await withRequestContext(supportWorker, async (db) =>
      listMyLearning(db, supportWorker),
    );
    const item = board.items.find((row) => row.courseId === courseId);
    expect(item?.assignmentId).toBe(created.id);
    expect(item?.dueAt).toBe(created.dueAt);

    const attempt = await withRequestContext(supportWorker, async (db) =>
      startOrResumeAttempt(db, supportWorker, courseId, "http://localhost:4000"),
    );
    const linked = await owner.query<{ assignment_id: string }>(
      "SELECT assignment_id::text FROM course_attempt WHERE id = $1",
      [attempt.id],
    );
    expect(linked.rows[0]?.assignment_id).toBe(created.id);
  });

  it("assigns a home with an explicit due date and sends a due reminder after the cooldown", async () => {
    const dueAt = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const created = await withRequestContext(manager, async (db) =>
      createAssignment(db, manager, {
        courseId,
        assigneeType: "home",
        assigneeHomeId: ids.north,
        dueAt,
      }),
    );
    expect(created.assigneeType).toBe("home");
    await owner.query("UPDATE course_assignment SET last_reminded_at = now() - interval '4 days' WHERE id = $1", [
      created.id,
    ]);
    const result = await withRequestContext(manager, async (db) =>
      dispatchLearningReminders(db, manager),
    );
    expect(result.checked).toBeGreaterThanOrEqual(1);
    expect(result.emailQueued).toBeGreaterThanOrEqual(1);
  });
});

async function clearFixture(owner: Client) {
  await owner.query("DELETE FROM learning_reminder WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM staff_task WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM certificate WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM course_attempt WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM course_assignment WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM course_package WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM course WHERE tenant_id = $1", [ids.tenantA]);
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
