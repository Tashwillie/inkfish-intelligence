import "reflect-metadata";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync, strToU8 } from "fflate";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccessDeniedError, closeRequestContext, withRequestContext, type RequestContext, type RequestDb } from "../tenancy/public";
import { createCourse, uploadCoursePackage } from "./courses";
import {
  commitAttemptCmi,
  getAttemptDetail,
  listMyLearning,
  startOrResumeAttempt,
} from "./attempts";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-000000000f01",
  north: "00000000-0000-4000-8000-000000000f02",
  manager: "00000000-0000-4000-8000-000000000f03",
  worker: "00000000-0000-4000-8000-000000000f04",
  assignmentManager: "00000000-0000-4000-8000-000000000f05",
  assignmentWorker: "00000000-0000-4000-8000-000000000f06",
  outsider: "00000000-0000-4000-8000-000000000f07",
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

const outsider: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.outsider,
  role: "residential_support_worker",
  homeIds: [ids.north],
  authorityId: null,
};

describe("my learning access", () => {
  it("refuses an unknown role before it reads", async () => {
    const db = {
      $queryRaw: () => Promise.reject(new Error("read")),
    } as unknown as RequestDb;
    await expect(
      listMyLearning(db, { ...supportWorker, role: "tenant_admin" }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe("learner attempts and cmi", () => {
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
    // Same lock as courses.spec so concurrent suite setup does not race on GRANT.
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
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Attempt Org', 'starter')", [
      ids.tenantA,
    ]);
    await owner.query("INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'Attempt House', 2)", [
      ids.north,
      ids.tenantA,
    ]);
    await owner.query(
      `INSERT INTO app_user (id, tenant_id, email, name, status) VALUES
        ($1, $4, 'morgan.attempts@example.test', 'Morgan Manager', 'active'),
        ($2, $4, 'wes.attempts@example.test', 'Wes Worker', 'active'),
        ($3, $4, 'oli.outsider@example.test', 'Oli Outsider', 'active')`,
      [ids.manager, ids.worker, ids.outsider, ids.tenantA],
    );
    await owner.query(
      `INSERT INTO role_assignment (id, tenant_id, user_id, role, scope_type, scope_id, valid_from, created_by)
       VALUES
         ($1, $3, $4, 'registered_manager', 'home', $5, now(), $4),
         ($2, $3, $6, 'residential_support_worker', 'home', $5, now(), $4)`,
      [ids.assignmentManager, ids.assignmentWorker, ids.tenantA, ids.manager, ids.north, ids.worker],
    );

    const course = await withRequestContext(manager, async (db) =>
      createCourse(db, manager, {
        title: "Medication awareness",
        category: "medication",
        mandatoryForRoles: ["residential_support_worker"],
        refresherMonths: 12,
        status: "active",
      }),
    );
    courseId = course.id;
    const xml = `<?xml version="1.0"?>
      <manifest identifier="MANIFEST-MED" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
        xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2">
        <metadata><schemaversion>1.2</schemaversion></metadata>
        <organizations><organization identifier="ORG1"><title>Medication</title></organization></organizations>
        <resources>
          <resource identifier="RES1" type="webcontent" adlcp:scormtype="sco" href="index.html" />
        </resources>
      </manifest>`;
    const zip = zipSync({
      "imsmanifest.xml": strToU8(xml),
      "index.html": strToU8("<html><body>medication</body></html>"),
    });
    await withRequestContext(manager, async (db) =>
      uploadCoursePackage(db, manager, courseId, { zip, fileName: "med.zip" }),
    );
  }, 120_000);

  afterAll(async () => {
    await clearFixture(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("lists mandatory courses, starts an attempt, commits CMI and bookmark, and resumes", async () => {
    const board = await withRequestContext(supportWorker, async (db) => listMyLearning(db, supportWorker));
    expect(board.items.some((item) => item.courseId === courseId && item.canPlay)).toBe(true);

    const started = await withRequestContext(supportWorker, async (db) =>
      startOrResumeAttempt(db, supportWorker, courseId, "http://localhost:4000"),
    );
    expect(started.courseId).toBe(courseId);
    expect(started.completionStatus).toBe("incomplete");
    expect(started.launch.url).toContain("/courses/packages/");

    const committed = await withRequestContext(supportWorker, async (db) =>
      commitAttemptCmi(
        db,
        supportWorker,
        started.id,
        {
          cmiData: {
            "cmi.core.lesson_status": "incomplete",
            "cmi.core.lesson_location": "page-2",
            "cmi.core.score.raw": "40",
            "cmi.core.session_time": "00:05:00",
          },
          bookmark: "page-2",
        },
        "http://localhost:4000",
      ),
    );
    expect(committed.bookmark).toBe("page-2");
    expect(committed.score).toBe(40);
    expect(committed.completionStatus).toBe("incomplete");

    const resumed = await withRequestContext(supportWorker, async (db) =>
      startOrResumeAttempt(db, supportWorker, courseId, "http://localhost:4000"),
    );
    expect(resumed.id).toBe(started.id);
    expect(resumed.bookmark).toBe("page-2");

    const completed = await withRequestContext(supportWorker, async (db) =>
      commitAttemptCmi(
        db,
        supportWorker,
        started.id,
        {
          cmiData: {
            "cmi.core.lesson_status": "completed",
            "cmi.core.score.raw": "90",
          },
        },
        "http://localhost:4000",
      ),
    );
    expect(completed.completionStatus).toBe("completed");
    expect(completed.completedAt).toBeTruthy();
    expect(completed.certificateIssued).toBe(true);
    expect(completed.certificateId).toBeTruthy();
    expect(completed.certificateExpiresAt).toBeTruthy();
  });

  it("hides another learner's attempt", async () => {
    const mine = await withRequestContext(supportWorker, async (db) =>
      startOrResumeAttempt(db, supportWorker, courseId, "http://localhost:4000"),
    );
    await expect(
      withRequestContext(outsider, async (db) =>
        getAttemptDetail(db, outsider, mine.id, "http://localhost:4000"),
      ),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(
      withRequestContext(outsider, async (db) =>
        commitAttemptCmi(db, outsider, mine.id, { cmiData: { "cmi.core.lesson_status": "completed" } }, "http://localhost:4000"),
      ),
    ).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

async function clearFixture(owner: Client) {
  await owner.query("DELETE FROM certificate WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM course_attempt WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM course_assignment WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM course_package WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM course WHERE tenant_id = $1", [ids.tenantA]);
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
