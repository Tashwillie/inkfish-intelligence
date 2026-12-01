import "reflect-metadata";
import { execSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync, strToU8 } from "fflate";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  AccessDeniedError,
  closeRequestContext,
  withRequestContext,
  type RequestContext,
} from "../tenancy/public";
import { commitAttemptCmi, startOrResumeAttempt } from "./attempts";
import { createCourse, uploadCoursePackage } from "./courses";
import { listTrainingMatrix } from "./training";
import { attachQualificationEvidence, recordExternalQualification } from "../workforce/public";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-000000000c51",
  north: "00000000-0000-4000-8000-000000000c52",
  manager: "00000000-0000-4000-8000-000000000c53",
  worker: "00000000-0000-4000-8000-000000000c54",
  staff: "00000000-0000-4000-8000-000000000c55",
  roleManager: "00000000-0000-4000-8000-000000000c56",
  roleWorker: "00000000-0000-4000-8000-000000000c57",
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

describe("training matrix, certificates and qualifications", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;
  let courseId = "";

  beforeAll(async () => {
    process.env.QUALIFICATION_EVIDENCE_ROOT = mkdtempSync(path.join(tmpdir(), "inkfish-qual-"));
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(requiredEnv("DATABASE_URL")).password);
    const quoted = await owner.query<{ literal: string }>(
      "SELECT quote_literal($1::text) AS literal",
      [password],
    );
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
    await owner.query(
      "INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Matrix Org', 'starter')",
      [ids.tenantA],
    );
    await owner.query(
      "INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'Matrix House', 2)",
      [ids.north, ids.tenantA],
    );
    await owner.query(
      `INSERT INTO app_user (id, tenant_id, email, name, status) VALUES
        ($1, $3, 'morgan.matrix@example.test', 'Morgan Manager', 'active'),
        ($2, $3, 'alex.matrix@example.test', 'Alex Morgan', 'active')`,
      [ids.manager, ids.worker, ids.tenantA],
    );
    await owner.query(
      `INSERT INTO role_assignment (id, tenant_id, user_id, role, scope_type, scope_id, valid_from, created_by)
       VALUES
         ($1, $3, $4, 'registered_manager', 'home', $5, now(), $4),
         ($2, $3, $6, 'residential_support_worker', 'home', $5, now(), $4)`,
      [ids.roleManager, ids.roleWorker, ids.tenantA, ids.manager, ids.north, ids.worker],
    );
    await owner.query(
      `INSERT INTO staff_member (id, tenant_id, user_id, role, home_ids, start_date, created_by)
       VALUES ($1, $2, $3, 'residential_support_worker', ARRAY[$4::uuid], '2025-01-15', $5)`,
      [ids.staff, ids.tenantA, ids.worker, ids.north, ids.manager],
    );

    const course = await withRequestContext(manager, async (db) =>
      createCourse(db, manager, {
        title: "Safeguarding",
        category: "safeguarding",
        mandatoryForRoles: ["residential_support_worker"],
        refresherMonths: 12,
        status: "active",
      }),
    );
    courseId = course.id;
    const xml = `<?xml version="1.0"?>
      <manifest identifier="MANIFEST-SAFE" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
        xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2">
        <metadata><schemaversion>1.2</schemaversion></metadata>
        <organizations><organization identifier="ORG1"><title>Safeguarding</title></organization></organizations>
        <resources>
          <resource identifier="RES1" type="webcontent" adlcp:scormtype="sco" href="index.html" />
        </resources>
      </manifest>`;
    const zip = zipSync({
      "imsmanifest.xml": strToU8(xml),
      "index.html": strToU8("<html><body>safeguarding</body></html>"),
    });
    await withRequestContext(manager, async (db) =>
      uploadCoursePackage(db, manager, courseId, { zip, fileName: "safe.zip" }),
    );
  }, 120_000);

  afterAll(async () => {
    await clearFixture(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("issues one certificate on a pass, then turns amber and red as it expires", async () => {
    const started = await withRequestContext(supportWorker, async (db) =>
      startOrResumeAttempt(db, supportWorker, courseId, "http://localhost:4000"),
    );
    const failed = await withRequestContext(supportWorker, async (db) =>
      commitAttemptCmi(
        db,
        supportWorker,
        started.id,
        { completionStatus: "completed", successStatus: "failed", score: 20 },
        "http://localhost:4000",
      ),
    );
    expect(failed.certificateIssued).toBe(false);
    expect(failed.certificateId).toBeNull();

    const passed = await withRequestContext(supportWorker, async (db) =>
      commitAttemptCmi(
        db,
        supportWorker,
        started.id,
        { completionStatus: "completed", successStatus: "passed", score: 90 },
        "http://localhost:4000",
      ),
    );
    expect(passed.certificateIssued).toBe(true);
    const again = await withRequestContext(supportWorker, async (db) =>
      commitAttemptCmi(
        db,
        supportWorker,
        started.id,
        { completionStatus: "completed", successStatus: "passed", score: 90 },
        "http://localhost:4000",
      ),
    );
    expect(again.certificateIssued).toBe(false);
    expect(again.certificateId).toBe(passed.certificateId);

    const inDate = await withRequestContext(manager, async (db) => listTrainingMatrix(db, manager));
    const cell = inDate.rows[0]?.cells.find((item) => item.courseId === courseId);
    expect(cell?.status).toBe("in_date");
    expect(inDate.timescales.find((item) => item.type === "L3")?.verified).toBe(false);
    expect(inDate.timescales.find((item) => item.type === "L3")?.withinMonths).toBe(24);
    expect(inDate.timescales.find((item) => item.type === "L5")?.withinMonths).toBe(36);

    await owner.query(
      `UPDATE certificate
       SET issued_at = now() - interval '20 days', expires_at = now() + interval '10 days'
       WHERE id = $1`,
      [passed.certificateId],
    );
    const expiring = await withRequestContext(manager, async (db) =>
      listTrainingMatrix(db, manager),
    );
    expect(expiring.rows[0]?.cells.find((item) => item.courseId === courseId)?.status).toBe(
      "expiring",
    );
    expect(expiring.figures.expiringWithin30).toBeGreaterThan(0);

    await owner.query(
      `UPDATE certificate
       SET issued_at = now() - interval '40 days', expires_at = now() - interval '1 day'
       WHERE id = $1`,
      [passed.certificateId],
    );
    const overdue = await withRequestContext(manager, async (db) =>
      listTrainingMatrix(db, manager),
    );
    expect(overdue.rows[0]?.cells.find((item) => item.courseId === courseId)?.status).toBe(
      "overdue",
    );
    expect(overdue.rows[0]?.cells.find((item) => item.courseId === courseId)?.label).toBe(
      "Expired",
    );
  });

  it("sets the Level 3 due date from the unverified 24 month timescale and stores evidence", async () => {
    const recorded = await withRequestContext(manager, async (db) =>
      recordExternalQualification(db, manager, {
        staffId: ids.staff,
        type: "L3",
        achievedAt: null,
      }),
    );
    expect(recorded.dueBy).toBe("2027-01-15");
    expect(recorded.status).toBe("required");
    expect(recorded.hasEvidence).toBe(false);

    const withFile = await withRequestContext(manager, async (db) =>
      attachQualificationEvidence(db, manager, recorded.id, {
        contentType: "application/pdf",
        bytes: new Uint8Array(Buffer.from("%PDF-1.4 synthetic evidence")),
      }),
    );
    expect(withFile.hasEvidence).toBe(true);

    await expect(
      withRequestContext(supportWorker, (db) => listTrainingMatrix(db, supportWorker)),
    ).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

async function clearFixture(owner: Client) {
  await owner.query("DELETE FROM qualification WHERE tenant_id = $1", [ids.tenantA]);
  await owner.query("DELETE FROM qualification_timescale WHERE tenant_id = $1", [ids.tenantA]);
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
