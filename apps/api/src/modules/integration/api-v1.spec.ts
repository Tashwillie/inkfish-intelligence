import "reflect-metadata";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRequestContext, withRequestContext, type RequestContext } from "../tenancy/public";
import {
  ApiClientError,
  authenticateBearer,
  createApiClient,
  decodeCursor,
  listHomesV1,
  matchApiClient,
  pageItems,
  saveAccessToken,
  withIdempotency,
} from "./api-v1";

const apiRoot = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../.."), "apps", "api");

const ids = {
  tenant: "00000000-0000-4000-8000-000000000db1",
  other: "00000000-0000-4000-8000-000000000db2",
  home: "00000000-0000-4000-8000-000000000db3",
  otherHome: "00000000-0000-4000-8000-000000000db4",
  user: "00000000-0000-4000-8000-000000000db5",
};

const manager: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.user,
  role: "responsible_individual",
  homeIds: [],
  authorityId: null,
};

describe("API cursors", () => {
  it("pages without exposing the offset as a raw number", () => {
    const page = pageItems(["a", "b", "c"], null, 2);
    expect(page.data).toEqual(["a", "b"]);
    expect(page.nextCursor).toBeTruthy();
    expect(decodeCursor(page.nextCursor)).toBe(2);
    expect(pageItems(["a", "b", "c"], page.nextCursor, 2).data).toEqual(["c"]);
  });

  it("rejects a cursor that is not one of ours", () => {
    expect(() => decodeCursor("@@@")).toThrow(ApiClientError);
  });
});

describe("API clients", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;

  beforeAll(async () => {
    owner = new Client({ connectionString: migrationUrl });
    await owner.connect();
    await owner.query("SELECT pg_advisory_lock(481081)");
    try {
      execSync("pnpm exec prisma migrate deploy", {
        cwd: apiRoot,
        env: { ...process.env, DATABASE_MIGRATION_URL: migrationUrl },
        stdio: "pipe",
      });
    } finally {
      await owner.query("SELECT pg_advisory_unlock(481081)");
    }
    await clear(owner);
    await owner.query(
      `INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'API Org', 'starter'), ($2, $2, 'Other API', 'starter')`,
      [ids.tenant, ids.other],
    );
    await owner.query(
      `INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $3, 'API House', 2), ($2, $4, 'Other House', 2)`,
      [ids.home, ids.otherHome, ids.tenant, ids.other],
    );
    await owner.query(
      "INSERT INTO app_user (id, tenant_id, email, name, status) VALUES ($1, $2, 'ri.api@example.test', 'Riley API', 'active')",
      [ids.user, ids.tenant],
    );
  }, 120_000);

  afterAll(async () => {
    await clear(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("issues a token that can read this tenant's homes only", async () => {
    const created = await withRequestContext(manager, (db) =>
      createApiClient(db, manager, { name: "Council export", scopes: ["homes:read"] }),
    );
    const caller = await withRequestContext(manager, (db) =>
      matchApiClient(db, { clientKey: created.clientKey, secret: created.secret }),
    );
    const token = await withRequestContext(caller.context, (db) => saveAccessToken(db, caller));
    const authed = await withRequestContext(caller.context, (db) => authenticateBearer(db, `Bearer ${token.accessToken}`));
    const homes = await withRequestContext(authed.context, (db) => listHomesV1(db, authed, null, 50));
    expect(homes.data.map((home) => home.id)).toEqual([ids.home]);
    expect(homes.data[0]?.name).toBe("API House");
    const replay = await withRequestContext(caller.context, (db) =>
      withIdempotency(db, caller, "same-key-01", "hash-1", async () => ({ status: 200, body: { ok: true } })),
    );
    const again = await withRequestContext(caller.context, (db) =>
      withIdempotency(db, caller, "same-key-01", "hash-1", async () => ({ status: 200, body: { ok: false } })),
    );
    expect(again.replayed).toBe(true);
    expect(again.body).toEqual(replay.body);
    await expect(
      withRequestContext(caller.context, (db) =>
        withIdempotency(db, caller, "same-key-01", "hash-2", async () => ({ status: 200, body: { ok: true } })),
      ),
    ).rejects.toBeInstanceOf(ApiClientError);
  });
});

async function clear(owner: Client) {
  for (const tenant of [ids.tenant, ids.other]) {
    await owner.query("DELETE FROM idempotency_key WHERE tenant_id = $1", [tenant]);
    await owner.query("DELETE FROM api_rate_bucket WHERE tenant_id = $1", [tenant]);
    await owner.query("DELETE FROM api_access_token WHERE tenant_id = $1", [tenant]);
    await owner.query("DELETE FROM api_client WHERE tenant_id = $1", [tenant]);
    await owner.query("DELETE FROM audit_event WHERE tenant_id = $1", [tenant]);
    await owner.query("DELETE FROM home WHERE tenant_id = $1", [tenant]);
    await owner.query("DELETE FROM app_user WHERE tenant_id = $1", [tenant]);
    await owner.query("DELETE FROM tenant WHERE id = $1", [tenant]);
  }
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for integration tests.`);
  return value;
}
