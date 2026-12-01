import "reflect-metadata";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addDays } from "@inkfish/rules";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRequestContext, withRequestContext, type RequestContext } from "../tenancy/public";
import { complianceJobId, listTenantRunners, nightlyRepeat } from "./nightly";
import { londonDay, runNightlyCompliance } from "./runner";
import { listActions } from "./actions-board";
import { addReg44Recommendation, logReg44Visit } from "./reg44";
import { listGroupHomes } from "./group";
import { readinessBoard } from "./readiness";
import { listOverdue } from "./thresholds";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");
const opaque = Buffer.from("opaque-fixture-not-plaintext");

const ids = {
  tenant: "00000000-0000-4000-8000-000000000d71",
  home: "00000000-0000-4000-8000-000000000d72",
  user: "00000000-0000-4000-8000-000000000d73",
  child: "00000000-0000-4000-8000-000000000d74",
  role: "00000000-0000-4000-8000-000000000d75",
  log: "00000000-0000-4000-8000-000000000d76",
};

const ri: RequestContext = {
  tenantId: ids.tenant,
  userId: ids.user,
  role: "responsible_individual",
  homeIds: [],
  authorityId: null,
};

describe("nightly compliance schedule", () => {
  it("runs at 02:00 London and uses one job id per tenant per day", () => {
    expect(nightlyRepeat).toEqual({ pattern: "0 2 * * *", tz: "Europe/London" });
    expect(complianceJobId(ids.tenant, "2026-12-01")).toBe(`compliance-${ids.tenant}-2026-12-01`);
  });

  it("lists one responsible individual per tenant", async () => {
    const runners = await listTenantRunners({
      query: async () => ({ rows: [{ tenantId: ids.tenant, userId: ids.user }] }),
    });
    expect(runners).toEqual([{ tenantId: ids.tenant, userId: ids.user }]);
  });
});

describe("nightly compliance run", () => {
  const migrationUrl = requiredEnv("DATABASE_MIGRATION_URL");
  let owner: Client;

  beforeAll(async () => {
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
    await clear(owner);
    await owner.query(
      "INSERT INTO tenant (id, tenant_id, name, plan) VALUES ($1, $1, 'Runner Org', 'starter')",
      [ids.tenant],
    );
    await owner.query(
      "INSERT INTO home (id, tenant_id, name, capacity) VALUES ($1, $2, 'Runner House', 1)",
      [ids.home, ids.tenant],
    );
    await owner.query(
      "INSERT INTO app_user (id, tenant_id, email, name, status) VALUES ($1, $2, 'ri.runner@example.test', 'Riley Runner', 'active')",
      [ids.user, ids.tenant],
    );
    await owner.query(
      `INSERT INTO role_assignment (id, tenant_id, user_id, role, scope_type, scope_id, valid_from, created_by)
       VALUES ($1, $2, $3, 'responsible_individual', 'tenant', $2, now(), $3)`,
      [ids.role, ids.tenant, ids.user],
    );
    await owner.query(
      `INSERT INTO child (
        id, tenant_id, home_id, pseudonymous_id,
        legal_name_enc, legal_name_blind, preferred_name_enc, preferred_name_blind,
        dob_enc, dob_blind, legal_status, admitted_at
      ) VALUES ($1, $2, $3, 'YP-RUNNER', $4, $4, $4, $4, $4, $4, 'looked_after', now())`,
      [ids.child, ids.tenant, ids.home, opaque],
    );
  }, 120_000);

  afterAll(async () => {
    await clear(owner);
    await owner.end();
    await closeRequestContext();
  });

  it("opens an action for a missing log and closes it when a later run is green", async () => {
    const first = await withRequestContext(ri, (db) => runNightlyCompliance(db, ri));
    expect(first.opened).toBeGreaterThan(0);
    const red = await withRequestContext(
      ri,
      (db) =>
        db.$queryRaw<Array<{ status: string }>>`
        SELECT status FROM rule_result
        WHERE rule_code = 'QS1-DAILY-LOG' AND scope_id = ${ids.child}::uuid
        ORDER BY created_at DESC
        LIMIT 1
      `,
    );
    expect(red[0]?.status).toBe("red");

    const today = londonDay(new Date());
    const yesterday = addDays(today, -1);
    await owner.query(
      `INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at,
        signed_at, signed_by, current_version
      ) VALUES ($1, $2, $3, $4, $5, 'daily_log', 'signed', $6::timestamptz, now(), $5, 1)`,
      [ids.log, ids.tenant, ids.child, ids.home, ids.user, `${yesterday}T12:00:00.000Z`],
    );

    const second = await withRequestContext(ri, (db) => runNightlyCompliance(db, ri));
    expect(second.closed).toBeGreaterThan(0);
    const history = await owner.query<{ status: string }>(
      "SELECT status FROM rule_result WHERE rule_code = 'QS1-DAILY-LOG' AND scope_id = $1 ORDER BY created_at",
      [ids.child],
    );
    expect(history.rows.map((row) => row.status)).toEqual(["red", "green"]);
    const openLogs = await owner.query<{ count: string }>(
      `SELECT count(*)::text AS count
       FROM compliance_action AS a
       JOIN rule_result AS r ON r.id = a.source_id
       WHERE r.rule_code = 'QS1-DAILY-LOG' AND r.scope_id = $1 AND a.status = 'open'`,
      [ids.child],
    );
    expect(openLogs.rows[0]?.count).toBe("0");
    const overdue = await withRequestContext(ri, (db) => listOverdue(db, ri, londonDay(new Date())));
    expect(overdue.some((item) => item.kind === "action" && item.regulationReference.length > 0)).toBe(true);
    const board = await withRequestContext(ri, (db) => readinessBoard(db, ri));
    const qs1 = board.standards.find((item) => item.code === "QS1");
    expect(qs1?.status).toBe("green");
    expect(board.results.some((item) => item.ruleCode === "QS1-DAILY-LOG" && item.evidenceRecordIds.length > 0)).toBe(
      true,
    );
    const actions = await withRequestContext(ri, (db) => listActions(db, ri));
    expect(actions.some((item) => item.status === "closed" && item.ruleCode === "QS1-DAILY-LOG")).toBe(true);
    expect(actions.some((item) => item.status === "open")).toBe(true);
  });

  it("turns a Reg 44 recommendation into an action without a visitor account", async () => {
    const visit = await withRequestContext(ri, (db) =>
      logReg44Visit(db, ri, {
        homeId: ids.home,
        visitedOn: "2026-11-12",
        visitorName: "Pat Ellis",
        visitType: "unannounced",
        childrenSpokenTo: 0,
        childrenLivingThere: 0,
        reportReceivedOn: "2026-11-18",
      }),
    );
    const recommendation = await withRequestContext(ri, (db) =>
      addReg44Recommendation(db, ri, visit.id, {
        body: "Record a fire drill",
        standardCode: "QS7",
        ownerId: ids.user,
        dueOn: "2026-12-20",
      }),
    );
    expect(recommendation.actionId).toBeTruthy();
    const actions = await withRequestContext(ri, (db) => listActions(db, ri));
    expect(actions.some((item) => item.id === recommendation.actionId && item.source === "reg44")).toBe(true);
    const homes = await withRequestContext(ri, (db) => listGroupHomes(db, ri));
    expect(homes.some((home) => home.id === ids.home && home.green >= 1)).toBe(true);
  });
});

async function clear(owner: Client) {
  await owner.query("DELETE FROM audit_event WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM reg44_recommendation WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM reg44_visit WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM compliance_action WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM rule_result WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM rule_run WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM rule_pack_version WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM care_record WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM child WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM role_assignment WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM app_user WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM home WHERE tenant_id = $1", [ids.tenant]);
  await owner.query("DELETE FROM tenant WHERE id = $1", [ids.tenant]);
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for integration tests.`);
  return value;
}
