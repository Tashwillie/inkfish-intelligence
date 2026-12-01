import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Prisma } from "@prisma/client";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRequestContext, withRequestContext, type RequestContext } from "../tenancy/public";
import { validateBody } from "./validate-body";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenant: "00000000-0000-4000-8000-000000000901",
  home: "00000000-0000-4000-8000-000000000902",
  authority: "00000000-0000-4000-8000-000000000903",
  agreement: "00000000-0000-4000-8000-000000000904",
  manager: "00000000-0000-4000-8000-000000000905",
  child: "00000000-0000-4000-8000-000000000906",
  draft: "00000000-0000-4000-8000-000000000907",
  signed: "00000000-0000-4000-8000-000000000908",
  draftVersion: "00000000-0000-4000-8000-000000000909",
  signedVersion: "00000000-0000-4000-8000-00000000090a",
  draftStandard: "00000000-0000-4000-8000-00000000090b",
  signedStandard: "00000000-0000-4000-8000-00000000090c",
  amendVersion: "00000000-0000-4000-8000-00000000090d",
};

const manager: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.manager,
  role: "registered_manager",
  homeIds: [ids.home],
  authorityId: null,
};

const opaque = Buffer.from("opaque-fixture-not-plaintext");
const body = validateBody("daily_log", { what_happened: "Tea at the table." });

describe("care record immutability", () => {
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
    await clear(owner);
    const at = "2026-03-01T12:00:00.000Z";
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Care Tenant', 'starter')", [
      ids.tenant,
    ]);
    await owner.query(
      "INSERT INTO app_user (id, tenant_id, email, name, status) VALUES ($1, $2, 'rm.care@example.test', 'Care Manager', 'active')",
      [ids.manager, ids.tenant],
    );
    await owner.query("INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'Care House', 2)", [
      ids.home,
      ids.tenant,
    ]);
    await owner.query(
      "INSERT INTO authority (id, tenant_id, name, la_code) VALUES ($1, $2, 'Care Council', 'C901')",
      [ids.authority, ids.tenant],
    );
    await owner.query(
      "INSERT INTO data_sharing_agreement (id, tenant_id, authority_id, signed_at) VALUES ($1, $2, $3, $4)",
      [ids.agreement, ids.tenant, ids.authority, at],
    );
    await owner.query(
      `INSERT INTO tenant_data_key (tenant_id, key_version, wrapped_data_key, wrapped_blind_key)
       VALUES ($1, 1, $2, $2)`,
      [ids.tenant, opaque],
    );
    await owner.query(
      `INSERT INTO child (
        id, tenant_id, home_id, pseudonymous_id,
        legal_name_enc, legal_name_blind, preferred_name_enc, preferred_name_blind,
        dob_enc, dob_blind, legal_status, admitted_at
      ) VALUES (
        $1, $2, $3, 'YP-0906',
        $4, $4, $4, $4, $4, $4, 'looked_after', $5
      )`,
      [ids.child, ids.tenant, ids.home, opaque, at],
    );
    await owner.query(
      `INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version
      ) VALUES
        ($1, $3, $4, $5, $6, 'daily_log', 'draft', $7, 0),
        ($2, $3, $4, $5, $6, 'daily_log', 'draft', $7, 0)`,
      [ids.draft, ids.signed, ids.tenant, ids.child, ids.home, ids.manager, at],
    );
    await owner.query(
      `INSERT INTO record_standard (id, tenant_id, record_id, standard_code) VALUES
        ($1, $3, $4, 'QS2'),
        ($2, $3, $5, 'QS2')`,
      [ids.draftStandard, ids.signedStandard, ids.tenant, ids.draft, ids.signed],
    );
    await owner.query(
      `INSERT INTO record_version (id, tenant_id, record_id, version, body) VALUES
        ($1, $3, $4, 1, $6::jsonb),
        ($2, $3, $5, 1, $6::jsonb)`,
      [ids.draftVersion, ids.signedVersion, ids.tenant, ids.draft, ids.signed, JSON.stringify(body)],
    );
    await owner.query(
      `UPDATE care_record
       SET status = 'signed', signed_at = $2::timestamptz, signed_by = $3, current_version = 1
       WHERE id = $1`,
      [ids.signed, at, ids.manager],
    );
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await clear(owner);
    await owner.end();
  });

  it("rejects changes to a signed record body and deletes", async () => {
    await withRequestContext(manager, async (db) => {
      await expectDenied(() =>
        db.$executeRaw(Prisma.sql`UPDATE care_record SET type = 'incident' WHERE id = ${ids.signed}::uuid`),
      );
    });
    await withRequestContext(manager, async (db) => {
      await expectDenied(() =>
        db.$executeRaw(Prisma.sql`DELETE FROM care_record WHERE id = ${ids.signed}::uuid`),
      );
    });
    await withRequestContext(manager, async (db) => {
      await expectDenied(() =>
        db.$executeRaw(
          Prisma.sql`UPDATE record_version SET body = '{"what_happened":"changed"}'::jsonb WHERE id = ${ids.signedVersion}::uuid`,
        ),
      );
    });
    await withRequestContext(manager, async (db) => {
      await expectDenied(() =>
        db.$executeRaw(Prisma.sql`DELETE FROM record_standard WHERE id = ${ids.signedStandard}::uuid`),
      );
    });
  });

  it("allows an amendment version on a signed record", async () => {
    await withRequestContext(manager, async (db) => {
      const amended = validateBody("daily_log", {
        what_happened: "Tea at the table. Correction: fruit afterwards.",
      });
      await db.$executeRaw(
        Prisma.sql`INSERT INTO record_version (id, tenant_id, record_id, version, body, reason, created_by)
          VALUES (
            ${ids.amendVersion}::uuid,
            ${ids.tenant}::uuid,
            ${ids.signed}::uuid,
            2,
            ${JSON.stringify(amended)}::jsonb,
            'Corrected the evening detail.',
            ${ids.manager}::uuid
          )`,
      );
      await db.$executeRaw(
        Prisma.sql`UPDATE care_record SET current_version = 2 WHERE id = ${ids.signed}::uuid`,
      );
      const rows = await db.$queryRaw<Array<{ current_version: number; status: string }>>`
        SELECT current_version, status FROM care_record WHERE id = ${ids.signed}::uuid
      `;
      expect(rows[0]).toEqual({ current_version: 2, status: "signed" });
    });
  });

  it("still lets a draft record be edited before sign-off", async () => {
    await withRequestContext(manager, async (db) => {
      await db.$executeRaw(
        Prisma.sql`UPDATE care_record SET occurred_at = ${"2026-03-01T15:00:00.000Z"}::timestamptz WHERE id = ${ids.draft}::uuid`,
      );
      const rows = await db.$queryRaw<Array<{ status: string }>>`
        SELECT status FROM care_record WHERE id = ${ids.draft}::uuid
      `;
      expect(rows[0]?.status).toBe("draft");
    });
  });
});

async function expectDenied(run: () => Promise<unknown>) {
  let thrown: unknown;
  try {
    await run();
  } catch (error) {
    thrown = error;
  }
  expect(postgresCode(thrown)).toBe("42501");
}

async function clear(owner: Client) {
  await owner.query("DELETE FROM record_standard WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM record_version WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM care_record WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM child WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM tenant_data_key WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM data_sharing_agreement WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM home WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM authority WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM app_user WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM tenant WHERE id = $1", [ids.tenant]);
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
