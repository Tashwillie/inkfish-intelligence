import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Prisma } from "@prisma/client";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  closeRequestContext,
  withRequestContext,
  type RequestContext,
} from "../tenancy/public";
import { decryptUtf8, encryptSearchable, newTenantKeyMaterial } from "./field-crypto";
import { ensureTenantFieldKeys } from "./tenant-keys";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenant: "00000000-0000-4000-8000-000000000801",
  home: "00000000-0000-4000-8000-000000000802",
  otherHome: "00000000-0000-4000-8000-000000000803",
  authority: "00000000-0000-4000-8000-000000000804",
  agreement: "00000000-0000-4000-8000-000000000805",
  manager: "00000000-0000-4000-8000-000000000806",
  admin: "00000000-0000-4000-8000-000000000807",
  commissioner: "00000000-0000-4000-8000-000000000808",
  child: "00000000-0000-4000-8000-000000000809",
  placement: "00000000-0000-4000-8000-00000000080a",
};

const manager: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.manager,
  role: "registered_manager",
  homeIds: [ids.home],
  authorityId: null,
};

const admin: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.admin,
  role: "tenant_admin",
  homeIds: [],
  authorityId: null,
};

const commissioner: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.commissioner,
  role: "commissioner",
  homeIds: [],
  authorityId: ids.authority,
};

describe("child field isolation", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;
  const material = newTenantKeyMaterial();
  const legal = encryptSearchable("Jamie North", {
    dataKey: material.dataKey,
    blindKey: material.blindKey,
    keyVersion: material.keyVersion,
  });
  const preferred = encryptSearchable("Jamie", {
    dataKey: material.dataKey,
    blindKey: material.blindKey,
    keyVersion: material.keyVersion,
  });
  const dob = encryptSearchable("2012-04-01", {
    dataKey: material.dataKey,
    blindKey: material.blindKey,
    keyVersion: material.keyVersion,
  });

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
    const validFrom = "2026-01-01T00:00:00.000Z";
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Child Tenant', 'starter')", [
      ids.tenant,
    ]);
    await owner.query(
      `INSERT INTO app_user (id, tenant_id, email, name, status) VALUES
        ($1, $4, 'manager.child@example.test', 'Manager Child', 'active'),
        ($2, $4, 'admin.child@example.test', 'Admin Child', 'active'),
        ($3, $4, 'commissioner.child@example.test', 'Commissioner Child', 'active')`,
      [ids.manager, ids.admin, ids.commissioner, ids.tenant],
    );
    await owner.query(
      `INSERT INTO home (id, tenant_id, name, capacity) VALUES
        ($1, $3, 'Child House', 2),
        ($2, $3, 'Other Child House', 1)`,
      [ids.home, ids.otherHome, ids.tenant],
    );
    await owner.query(
      "INSERT INTO authority (id, tenant_id, name, la_code) VALUES ($1, $2, 'Child Council', 'C801')",
      [ids.authority, ids.tenant],
    );
    await owner.query(
      "INSERT INTO data_sharing_agreement (id, tenant_id, authority_id, signed_at) VALUES ($1, $2, $3, $4)",
      [ids.agreement, ids.tenant, ids.authority, validFrom],
    );
    await owner.query(
      `INSERT INTO tenant_data_key (tenant_id, key_version, wrapped_data_key, wrapped_blind_key)
       VALUES ($1, $2, $3, $4)`,
      [ids.tenant, material.keyVersion, material.wrappedDataKey, material.wrappedBlindKey],
    );
    await owner.query(
      `INSERT INTO child (
        id, tenant_id, home_id, pseudonymous_id,
        legal_name_enc, legal_name_blind, preferred_name_enc, preferred_name_blind,
        dob_enc, dob_blind, legal_status, admitted_at
      ) VALUES (
        $1, $2, $3, 'YP-0809',
        $4, $5, $6, $7, $8, $9,
        'section_20', $10
      )`,
      [
        ids.child,
        ids.tenant,
        ids.home,
        legal.ciphertext,
        legal.blind,
        preferred.ciphertext,
        preferred.blind,
        dob.ciphertext,
        dob.blind,
        validFrom,
      ],
    );
    await owner.query(
      `INSERT INTO placement (id, tenant_id, child_id, authority_id, started_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [ids.placement, ids.tenant, ids.child, ids.authority, validFrom],
    );
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await clear(owner);
    await owner.end();
  });

  it("lets a manager decrypt identifiers and find a child by blind index", async () => {
    await withRequestContext(manager, async (db) => {
      const keys = await ensureTenantFieldKeys(db, ids.tenant);
      const rows = await db.$queryRaw<Array<{ legal_name_enc: Buffer }>>`
        SELECT legal_name_enc
        FROM child
        WHERE legal_name_blind = ${legal.blind}
      `;
      expect(rows).toHaveLength(1);
      expect(decryptUtf8(rows[0]!.legal_name_enc, keys.dataKey)).toBe("Jamie North");
      expect(rows[0]!.legal_name_enc.includes(Buffer.from("Jamie North", "utf8"))).toBe(false);
    });
  });

  it("hides children from a tenant admin", async () => {
    await withRequestContext(admin, async (db) => {
      const rows = await db.$queryRaw<Array<{ id: string }>>`SELECT id FROM child`;
      expect(rows).toEqual([]);
    });
  });

  it("lets a commissioner see a placed child and refuses a delete", async () => {
    await withRequestContext(commissioner, async (db) => {
      const rows = await db.$queryRaw<Array<{ id: string }>>`SELECT id FROM child`;
      expect(rows.map((row) => row.id)).toEqual([ids.child]);
      let thrown: unknown;
      try {
        await db.$executeRaw(Prisma.sql`DELETE FROM child WHERE id = ${ids.child}::uuid`);
      } catch (error) {
        thrown = error;
      }
      expect(postgresCode(thrown)).toBe("42501");
    });
  });
});

async function clear(owner: Client) {
  await owner.query("DELETE FROM placement WHERE tenant_id = $1", [ids.tenant]);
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
