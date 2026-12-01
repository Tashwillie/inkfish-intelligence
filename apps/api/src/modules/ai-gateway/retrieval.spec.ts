import "reflect-metadata";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRequestContext, withRequestContext, type RequestContext } from "../tenancy/public";
import { createDraft, decideDraft } from "./drafts";
import { searchSignedRecords, storeSignedEmbedding, stubEmbedding } from "./retrieval";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");
const opaque = Buffer.from("opaque-fixture-not-plaintext");

const ids = {
  tenant: "00000000-0000-4000-8000-000000000d81",
  north: "00000000-0000-4000-8000-000000000d82",
  south: "00000000-0000-4000-8000-000000000d83",
  user: "00000000-0000-4000-8000-000000000d84",
  childNorth: "00000000-0000-4000-8000-000000000d85",
  childSouth: "00000000-0000-4000-8000-000000000d86",
  recordNorth: "00000000-0000-4000-8000-000000000d87",
  recordSouth: "00000000-0000-4000-8000-000000000d88",
};

const manager: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.user,
  role: "registered_manager",
  homeIds: [ids.north],
  authorityId: null,
};

describe("stub embedding", () => {
  it("stays inside this process and has a fixed width", () => {
    expect(stubEmbedding("home from school")).toHaveLength(8);
    expect(stubEmbedding("home from school")).toEqual(stubEmbedding("home from school"));
  });
});

describe("scoped retrieval", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    const password = decodeURIComponent(new URL(requiredEnv("DATABASE_URL")).password);
    const quoted = await owner.query<{ literal: string }>("SELECT quote_literal($1::text) AS literal", [password]);
    const literal = quoted.rows[0]?.literal;
    if (!literal) throw new Error("Could not prepare the application role.");
    await owner.query("SELECT pg_advisory_lock(481051)");
    try {
      await owner.query(`
        DO $$ BEGIN
          CREATE ROLE inkfish_app LOGIN PASSWORD ${literal} NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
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
    await clear(owner);
    await owner.query("INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Retrieval Org', 'starter')", [
      ids.tenant,
    ]);
    await owner.query(
      "INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $3, 'North House', 2), ($2, $3, 'South House', 2)",
      [ids.north, ids.south, ids.tenant],
    );
    await owner.query(
      "INSERT INTO app_user (id, tenant_id, email, name, status) VALUES ($1, $2, 'rm.retrieval@example.test', 'Morgan Manager', 'active')",
      [ids.user, ids.tenant],
    );
    for (const [child, home] of [
      [ids.childNorth, ids.north],
      [ids.childSouth, ids.south],
    ] as const) {
      await owner.query(
        `INSERT INTO child (
          id, tenant_id, home_id, pseudonymous_id,
          legal_name_enc, legal_name_blind, preferred_name_enc, preferred_name_blind,
          dob_enc, dob_blind, legal_status, admitted_at
        ) VALUES ($1, $2, $3, $4, $5, $5, $5, $5, $5, $5, 'looked_after', now())`,
        [child, ids.tenant, home, `YP-${child.slice(-4)}`, opaque],
      );
    }
    await owner.query(
      `INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, signed_at, signed_by, current_version
      ) VALUES
        ($1, $2, $3, $4, $5, 'daily_log', 'signed', now(), now(), $5, 1),
        ($6, $2, $7, $8, $5, 'daily_log', 'signed', now(), now(), $5, 1)`,
      [
        ids.recordNorth,
        ids.tenant,
        ids.childNorth,
        ids.north,
        ids.user,
        ids.recordSouth,
        ids.childSouth,
        ids.south,
      ],
    );
  }, 120_000);

  afterAll(async () => {
    await clear(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("does not return another home even when that record is the closer match", async () => {
    await withRequestContext(manager, (db) =>
      storeSignedEmbedding(db, manager, { recordId: ids.recordNorth, text: "north home breakfast" }),
    );
    await owner.query(
      `INSERT INTO record_embedding (id, tenant_id, record_id, home_id, child_id, model_id, embedding, created_by)
       VALUES ($1, $2, $3, $4, $5, 'stub-v1', $6::vector, $7)`,
      [
        "00000000-0000-4000-8000-000000000d89",
        ids.tenant,
        ids.recordSouth,
        ids.south,
        ids.childSouth,
        `[${stubEmbedding("home from school").join(",")}]`,
        ids.user,
      ],
    );
    const found = await withRequestContext(manager, (db) =>
      searchSignedRecords(db, manager, { query: "home from school", limit: 5 }),
    );
    expect(found.map((row) => row.recordId)).not.toContain(ids.recordSouth);
    expect(found.map((row) => row.recordId)).toContain(ids.recordNorth);
  });

  it("keeps an AI draft until a named person approves it", async () => {
    const draft = await withRequestContext(manager, (db) =>
      createDraft(db, manager, {
        homeId: ids.north,
        outputType: "note",
        promptVersion: "system-v1",
        modelId: "stub",
        outputText: "Home from school [rec:log].",
      }),
    );
    expect(draft.status).toBe("draft");
    expect(draft.approverId).toBeNull();
    const decided = await withRequestContext(manager, (db) =>
      decideDraft(db, manager, {
        id: draft.id,
        decision: "approved",
        editedText: "Home from school, then tea [rec:log].",
      }),
    );
    expect(decided.status).toBe("approved");
    expect(decided.approverId).toBe(ids.user);
    expect(decided.editDiff).toContain("---");
  });
});

async function clear(owner: Client) {
  await owner.query("DELETE FROM ai_output WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM record_embedding WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM care_record WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM child WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM app_user WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM home WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM tenant WHERE id = $1", [ids.tenant]);
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for integration tests.`);
  return value;
}
