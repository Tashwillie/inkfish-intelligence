import "reflect-metadata";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync, strToU8 } from "fflate";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccessDeniedError, closeRequestContext, withRequestContext, type RequestContext, type RequestDb } from "../tenancy/public";
import { createCourse, createLaunchUrl, listCourses, uploadCoursePackage } from "./courses";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-000000000e01",
  north: "00000000-0000-4000-8000-000000000e02",
  manager: "00000000-0000-4000-8000-000000000e03",
  worker: "00000000-0000-4000-8000-000000000e04",
  assignmentManager: "00000000-0000-4000-8000-000000000e05",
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

describe("course catalogue access", () => {
  it("refuses a support worker before it reads", async () => {
    const db = {
      $queryRaw: () => Promise.reject(new Error("read")),
    } as unknown as RequestDb;
    await expect(listCourses(db, supportWorker)).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe("course catalogue and scorm upload", () => {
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
        ($2, $3, 'wes.worker@example.test', 'Wes Worker', 'active')`,
      [ids.manager, ids.worker, ids.tenantA],
    );
    await owner.query(
      `INSERT INTO role_assignment (id, tenant_id, user_id, role, scope_type, scope_id, valid_from, created_by)
       VALUES ($1, $2, $3, 'registered_manager', 'home', $4, now(), $3)`,
      [ids.assignmentManager, ids.tenantA, ids.manager, ids.north],
    );
  }, 120_000);

  afterAll(async () => {
    await clearFixture(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("creates a course, stores a validated SCORM package, and mints a launch URL", async () => {
    const course = await withRequestContext(manager, async (db) =>
      createCourse(db, manager, {
        title: "Fire safety",
        category: "fire_safety",
        mandatoryForRoles: ["residential_support_worker"],
        refresherMonths: 12,
        status: "active",
      }),
    );
    expect(course.title).toBe("Fire safety");

    const xml = `<?xml version="1.0"?>
      <manifest identifier="MANIFEST-FIRE" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
        xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2">
        <metadata><schemaversion>1.2</schemaversion></metadata>
        <organizations><organization identifier="ORG1"><title>Fire safety</title></organization></organizations>
        <resources>
          <resource identifier="RES1" type="webcontent" adlcp:scormtype="sco" href="index.html" />
        </resources>
      </manifest>`;
    const zip = zipSync({
      "imsmanifest.xml": strToU8(xml),
      "index.html": strToU8("<html><body>fire</body></html>"),
    });

    const uploaded = await withRequestContext(manager, async (db) =>
      uploadCoursePackage(db, manager, course.id, { zip, fileName: "fire.zip" }),
    );
    expect(uploaded.validation.scormVersion).toBe("1.2");
    expect(uploaded.package.moduleCount).toBe(1);

    const launch = await withRequestContext(manager, async (db) =>
      createLaunchUrl(db, manager, uploaded.package.id, "http://localhost:4000"),
    );
    expect(launch.url).toContain(`/courses/packages/${uploaded.package.id}/files/index.html`);
    expect(launch.url).toContain("token=");
    expect(launch.url).toContain(`tenantId=${ids.tenantA}`);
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
