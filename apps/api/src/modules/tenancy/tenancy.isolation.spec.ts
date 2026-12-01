import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client, type Client as PgClient } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { staffRoles } from "./public";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-0000000000a1",
  tenantB: "00000000-0000-4000-8000-0000000000b1",
  userRi: "00000000-0000-4000-8000-0000000000a2",
  userRm: "00000000-0000-4000-8000-0000000000a3",
  userNorth: "00000000-0000-4000-8000-0000000000a4",
  userSouth: "00000000-0000-4000-8000-0000000000a5",
  userCouncil: "00000000-0000-4000-8000-0000000000a6",
  userOther: "00000000-0000-4000-8000-0000000000b2",
  homeNorth: "00000000-0000-4000-8000-0000000000a7",
  homeSouth: "00000000-0000-4000-8000-0000000000a8",
  homeOther: "00000000-0000-4000-8000-0000000000b3",
  authorityA: "00000000-0000-4000-8000-0000000000a9",
  authorityB: "00000000-0000-4000-8000-0000000000b4",
  agreementA: "00000000-0000-4000-8000-0000000000aa",
  agreementB: "00000000-0000-4000-8000-0000000000b5",
  assignmentRi: "00000000-0000-4000-8000-0000000000c1",
  assignmentRm: "00000000-0000-4000-8000-0000000000c2",
  assignmentNorth: "00000000-0000-4000-8000-0000000000c3",
  assignmentSouth: "00000000-0000-4000-8000-0000000000c4",
  assignmentCouncil: "00000000-0000-4000-8000-0000000000c5",
  assignmentOther: "00000000-0000-4000-8000-0000000000c6",
};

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

async function withSession(
  appUrl: string,
  settings: Record<string, string>,
  run: (client: PgClient) => Promise<void>,
) {
  const client = new Client({ connectionString: appUrl });
  await client.connect();
  try {
    await client.query("BEGIN");
    for (const [key, value] of Object.entries(settings)) {
      await client.query("SELECT set_config($1, $2, true)", [`app.${key}`, value]);
    }
    await run(client);
    await client.query("ROLLBACK");
  } finally {
    await client.end();
  }
}

async function idsOf(client: PgClient, table: string): Promise<string[]> {
  const result = await client.query<{ id: string }>(`SELECT id FROM ${table} ORDER BY id`);
  return result.rows.map((row) => row.id);
}

describe("tenancy isolation", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  const appUrl = requiredEnv("DATABASE_URL");
  let owner: PgClient;

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(appUrl).password);
    const quoted = await owner.query<{ literal: string }>("SELECT quote_literal($1::text) AS literal", [password]);
    const literal = quoted.rows[0]?.literal;
    if (!literal) throw new Error("Could not prepare the application role.");
    // Serialise role setup when this suite starts beside the isolation suite.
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
    await owner.query("DELETE FROM record_standard WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM record_version WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM care_record WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM evidence_rule WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM criterion_standard WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM criterion WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM evaluation_area WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM quality_standard WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM regulation_ref WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM framework WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM relationship WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM plan WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM placement WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM child WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM tenant_data_key WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM data_sharing_agreement WHERE id = ANY($1::uuid[])", [
      [ids.agreementA, ids.agreementB],
    ]);
    await owner.query("DELETE FROM role_assignment WHERE id = ANY($1::uuid[])", [
      [
        ids.assignmentRi,
        ids.assignmentRm,
        ids.assignmentNorth,
        ids.assignmentSouth,
        ids.assignmentCouncil,
        ids.assignmentOther,
      ],
    ]);
    await owner.query("DELETE FROM home WHERE id = ANY($1::uuid[])", [[ids.homeNorth, ids.homeSouth, ids.homeOther]]);
    await owner.query("DELETE FROM authority WHERE id = ANY($1::uuid[])", [[ids.authorityA, ids.authorityB]]);
    await owner.query("DELETE FROM app_user WHERE id = ANY($1::uuid[])", [
      [ids.userRi, ids.userRm, ids.userNorth, ids.userSouth, ids.userCouncil, ids.userOther],
    ]);
    await owner.query("DELETE FROM tenant WHERE id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);

    await owner.query(
      `INSERT INTO tenant (id, tenant_id, name, plan) VALUES
        ($1, $1, 'North Tenant', 'starter'),
        ($2, $2, 'Other Tenant', 'starter')`,
      [ids.tenantA, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO app_user (id, tenant_id, email, name, status) VALUES
        ($1, $3, 'riley.wide@example.test', 'Riley Wide', 'active'),
        ($2, $3, 'morgan.lead@example.test', 'Morgan Lead', 'active'),
        ($4, $3, 'sam.north@example.test', 'Sam North', 'active'),
        ($5, $3, 'alex.south@example.test', 'Alex South', 'active'),
        ($6, $3, 'casey.council@example.test', 'Casey Council', 'active'),
        ($7, $8, 'jordan.other@example.test', 'Jordan Other', 'active')`,
      [ids.userRi, ids.userRm, ids.tenantA, ids.userNorth, ids.userSouth, ids.userCouncil, ids.userOther, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO home (id, tenant_id, name, capacity, rm_user_id) VALUES
        ($1, $4, 'North House', 2, $5),
        ($2, $4, 'South House', 2, NULL),
        ($3, $6, 'Other House', 2, NULL)`,
      [ids.homeNorth, ids.homeSouth, ids.homeOther, ids.tenantA, ids.userRm, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO authority (id, tenant_id, name, la_code) VALUES
        ($1, $3, 'North Council', 'N00'),
        ($2, $4, 'Other Council', 'O00')`,
      [ids.authorityA, ids.authorityB, ids.tenantA, ids.tenantB],
    );
    const validFrom = "2026-01-01T00:00:00.000Z";
    await owner.query(
      `INSERT INTO role_assignment (id, tenant_id, user_id, role, scope_type, scope_id, valid_from) VALUES
        ($1, $7, $8, 'responsible_individual', 'tenant', $7, $13),
        ($2, $7, $9, 'registered_manager', 'home', $10, $13),
        ($3, $7, $11, 'residential_support_worker', 'home', $10, $13),
        ($4, $7, $12, 'residential_support_worker', 'home', $14, $13),
        ($5, $7, $15, 'commissioner', 'authority', $16, $13),
        ($6, $17, $18, 'responsible_individual', 'tenant', $17, $13)`,
      [
        ids.assignmentRi,
        ids.assignmentRm,
        ids.assignmentNorth,
        ids.assignmentSouth,
        ids.assignmentCouncil,
        ids.assignmentOther,
        ids.tenantA,
        ids.userRi,
        ids.userRm,
        ids.homeNorth,
        ids.userNorth,
        ids.userSouth,
        validFrom,
        ids.homeSouth,
        ids.userCouncil,
        ids.authorityA,
        ids.tenantB,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO data_sharing_agreement (id, tenant_id, authority_id, signed_at) VALUES
        ($1, $3, $4, $6),
        ($2, $5, $7, $6)`,
      [ids.agreementA, ids.agreementB, ids.tenantA, ids.authorityA, ids.tenantB, validFrom, ids.authorityB],
    );
  }, 120_000);

  afterAll(async () => {
    await owner.query("DELETE FROM record_standard WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM record_version WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM care_record WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM evidence_rule WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM criterion_standard WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM criterion WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM evaluation_area WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM quality_standard WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM regulation_ref WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM framework WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM relationship WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM plan WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM placement WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM child WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM tenant_data_key WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM data_sharing_agreement WHERE id = ANY($1::uuid[])", [
      [ids.agreementA, ids.agreementB],
    ]);
    await owner.query("DELETE FROM role_assignment WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM home WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM authority WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM app_user WHERE tenant_id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.query("DELETE FROM tenant WHERE id = ANY($1::uuid[])", [[ids.tenantA, ids.tenantB]]);
    await owner.end();
  });

  it("lists the six MVP roles", () => {
    expect(staffRoles).toEqual([
      "residential_support_worker",
      "shift_lead",
      "registered_manager",
      "responsible_individual",
      "commissioner",
      "tenant_admin",
    ]);
  });

  it("shows a responsible individual only their own tenant", async () => {
    await withSession(
      appUrl,
      { tenant_id: ids.tenantA, user_id: ids.userRi, role: "responsible_individual" },
      async (client) => {
        await expect(idsOf(client, "home")).resolves.toEqual([ids.homeNorth, ids.homeSouth].sort());
        await expect(idsOf(client, "app_user")).resolves.toEqual(
          [ids.userCouncil, ids.userNorth, ids.userRi, ids.userRm, ids.userSouth].sort(),
        );
        await expect(idsOf(client, "authority")).resolves.toEqual([ids.authorityA]);
      },
    );
  });

  it("limits a registered manager to one home and its staff", async () => {
    await withSession(
      appUrl,
      {
        tenant_id: ids.tenantA,
        user_id: ids.userRm,
        role: "registered_manager",
        home_ids: `${ids.homeNorth},${ids.homeOther}`,
      },
      async (client) => {
        await expect(idsOf(client, "home")).resolves.toEqual([ids.homeNorth]);
        await expect(idsOf(client, "app_user")).resolves.toEqual([ids.userNorth, ids.userRm].sort());
        await expect(idsOf(client, "authority")).resolves.toEqual([]);
      },
    );
  });

  it("lets a commissioner see their authority and not the homes", async () => {
    await withSession(
      appUrl,
      {
        tenant_id: ids.tenantA,
        user_id: ids.userCouncil,
        role: "commissioner",
        authority_id: ids.authorityA,
      },
      async (client) => {
        await expect(idsOf(client, "home")).resolves.toEqual([]);
        await expect(idsOf(client, "authority")).resolves.toEqual([ids.authorityA]);
        await expect(idsOf(client, "data_sharing_agreement")).resolves.toEqual([ids.agreementA]);
        await expect(idsOf(client, "app_user")).resolves.toEqual([ids.userCouncil]);
      },
    );
  });

  it("returns nothing when the session has no tenant", async () => {
    await withSession(appUrl, {}, async (client) => {
      await expect(idsOf(client, "tenant")).resolves.toEqual([]);
      await expect(idsOf(client, "home")).resolves.toEqual([]);
      await expect(idsOf(client, "app_user")).resolves.toEqual([]);
    });
  });

  it("rejects a write into another tenant", async () => {
    await withSession(
      appUrl,
      { tenant_id: ids.tenantA, user_id: ids.userRi, role: "responsible_individual" },
      async (client) => {
        await expect(
          client.query(
            `INSERT INTO home (id, tenant_id, name, capacity)
             VALUES ('00000000-0000-4000-8000-0000000000d1', $1, 'Smuggled House', 1)`,
            [ids.tenantB],
          ),
        ).rejects.toMatchObject({ code: "42501" });
      },
    );
  });

  it("stops the application role from bypassing row-level security", async () => {
    const client = new Client({ connectionString: appUrl });
    await client.connect();
    try {
      await expect(client.query("SET ROLE inkfish_rls")).rejects.toThrow();
      await expect(client.query("ALTER TABLE home DISABLE ROW LEVEL SECURITY")).rejects.toThrow();
      await expect(client.query("SELECT migration_name FROM _prisma_migrations")).rejects.toMatchObject({
        code: "42501",
      });
    } finally {
      await client.end();
    }
  });
});
