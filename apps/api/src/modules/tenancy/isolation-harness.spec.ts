import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Prisma } from "@prisma/client";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { missingCoverage, quoteIdentifier } from "./isolation-harness";
import { closeRequestContext, withRequestContext, type RequestContext } from "./public";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const apiRoot = path.join(repoRoot, "apps", "api");

const ids = {
  tenantA: "00000000-0000-4000-8000-000000000101",
  tenantB: "00000000-0000-4000-8000-000000000102",
  userRi: "00000000-0000-4000-8000-000000000103",
  userNorth: "00000000-0000-4000-8000-000000000104",
  userSouth: "00000000-0000-4000-8000-000000000105",
  userOther: "00000000-0000-4000-8000-000000000106",
  homeA: "00000000-0000-4000-8000-000000000107",
  homeB: "00000000-0000-4000-8000-000000000108",
  authorityNorth: "00000000-0000-4000-8000-000000000109",
  authoritySouth: "00000000-0000-4000-8000-00000000010a",
  authorityOther: "00000000-0000-4000-8000-00000000010b",
  agreementNorth: "00000000-0000-4000-8000-00000000010c",
  agreementSouth: "00000000-0000-4000-8000-00000000010d",
  agreementOther: "00000000-0000-4000-8000-00000000010e",
  assignmentRi: "00000000-0000-4000-8000-000000000111",
  assignmentNorth: "00000000-0000-4000-8000-000000000112",
  assignmentSouth: "00000000-0000-4000-8000-000000000113",
  assignmentOther: "00000000-0000-4000-8000-000000000114",
  auditHome: "00000000-0000-4000-8000-000000000115",
  auditAdmin: "00000000-0000-4000-8000-000000000116",
  auditOther: "00000000-0000-4000-8000-000000000117",
  userStaff: "00000000-0000-4000-8000-000000000118",
  userOtherStaff: "00000000-0000-4000-8000-000000000119",
  assignmentStaff: "00000000-0000-4000-8000-00000000011a",
  assignmentOtherStaff: "00000000-0000-4000-8000-00000000011b",
  userSpareB: "00000000-0000-4000-8000-00000000011c",
  staffMemberNorth: "00000000-0000-4000-8000-000000000f01",
  staffMemberNorthLead: "00000000-0000-4000-8000-000000000f02",
  staffMemberOther: "00000000-0000-4000-8000-000000000f03",
  staffMemberOtherLead: "00000000-0000-4000-8000-000000000f04",
  qualificationNorth: "00000000-0000-4000-8000-000000000f05",
  qualificationOther: "00000000-0000-4000-8000-000000000f06",
  supervisionNorth: "00000000-0000-4000-8000-000000000f07",
  supervisionOther: "00000000-0000-4000-8000-000000000f08",
  staffShiftNorth: "00000000-0000-4000-8000-000000000f09",
  staffShiftOther: "00000000-0000-4000-8000-000000000f0a",
  leaveRequestNorth: "00000000-0000-4000-8000-000000000f0b",
  leaveRequestOther: "00000000-0000-4000-8000-000000000f0c",
  dataImportNorth: "00000000-0000-4000-8000-000000000f0d",
  dataImportOther: "00000000-0000-4000-8000-000000000f0e",
  courseNorth: "00000000-0000-4000-8000-000000000f21",
  courseOther: "00000000-0000-4000-8000-000000000f22",
  coursePackageNorth: "00000000-0000-4000-8000-000000000f23",
  coursePackageOther: "00000000-0000-4000-8000-000000000f24",
  courseAssignmentNorth: "00000000-0000-4000-8000-000000000f25",
  courseAssignmentOther: "00000000-0000-4000-8000-000000000f26",
  courseAttemptNorth: "00000000-0000-4000-8000-000000000f27",
  courseAttemptOther: "00000000-0000-4000-8000-000000000f28",
  certificateNorth: "00000000-0000-4000-8000-000000000f29",
  certificateOther: "00000000-0000-4000-8000-000000000f2a",
  learningReminderNorth: "00000000-0000-4000-8000-000000000f2b",
  learningReminderOther: "00000000-0000-4000-8000-000000000f2c",
  timescaleNorth: "00000000-0000-4000-8000-000000000f2d",
  timescaleOther: "00000000-0000-4000-8000-000000000f2e",
  rulePackNorth: "00000000-0000-4000-8000-000000000e21",
  rulePackOther: "00000000-0000-4000-8000-000000000e22",
  ruleRunNorth: "00000000-0000-4000-8000-000000000e23",
  ruleRunOther: "00000000-0000-4000-8000-000000000e24",
  ruleResultNorth: "00000000-0000-4000-8000-000000000e25",
  ruleResultOther: "00000000-0000-4000-8000-000000000e26",
  complianceActionNorth: "00000000-0000-4000-8000-000000000e27",
  complianceActionOther: "00000000-0000-4000-8000-000000000e28",
  thresholdNorth: "00000000-0000-4000-8000-000000000e41",
  thresholdOther: "00000000-0000-4000-8000-000000000e42",
  reg44VisitNorth: "00000000-0000-4000-8000-000000000e51",
  reg44VisitOther: "00000000-0000-4000-8000-000000000e52",
  reg44RecommendationNorth: "00000000-0000-4000-8000-000000000e53",
  reg44RecommendationOther: "00000000-0000-4000-8000-000000000e54",
  embeddingNorth: "00000000-0000-4000-8000-000000000e61",
  embeddingOther: "00000000-0000-4000-8000-000000000e62",
  aiOutputNorth: "00000000-0000-4000-8000-000000000e71",
  aiOutputOther: "00000000-0000-4000-8000-000000000e72",
  evidencePackApproved: "00000000-0000-4000-8000-000000000e81",
  evidencePackDraft: "00000000-0000-4000-8000-000000000e82",
  evidencePackOther: "00000000-0000-4000-8000-000000000e83",
  commissionerRequestNorth: "00000000-0000-4000-8000-000000000e84",
  commissionerRequestOther: "00000000-0000-4000-8000-000000000e85",
  apiClientNorth: "00000000-0000-4000-8000-000000000e91",
  apiClientOther: "00000000-0000-4000-8000-000000000e92",
  apiTokenNorth: "00000000-0000-4000-8000-000000000e93",
  apiTokenOther: "00000000-0000-4000-8000-000000000e94",
  idempotencyNorth: "00000000-0000-4000-8000-000000000e95",
  idempotencyOther: "00000000-0000-4000-8000-000000000e96",
  rateNorth: "00000000-0000-4000-8000-000000000e97",
  rateOther: "00000000-0000-4000-8000-000000000e98",
  webhookNorth: "00000000-0000-4000-8000-000000000ea1",
  webhookOther: "00000000-0000-4000-8000-000000000ea2",
  outboxNorth: "00000000-0000-4000-8000-000000000ea3",
  outboxOther: "00000000-0000-4000-8000-000000000ea4",
  mcpAllowNorth: "00000000-0000-4000-8000-000000000eb1",
  mcpAllowOther: "00000000-0000-4000-8000-000000000eb2",
  emailNorth: "00000000-0000-4000-8000-000000000ec1",
  emailOther: "00000000-0000-4000-8000-000000000ec2",
  childNorth: "00000000-0000-4000-8000-000000000181",
  childOther: "00000000-0000-4000-8000-000000000182",
  placementNorth: "00000000-0000-4000-8000-000000000183",
  placementOther: "00000000-0000-4000-8000-000000000184",
  planNorth: "00000000-0000-4000-8000-000000000185",
  planOther: "00000000-0000-4000-8000-000000000186",
  relationshipNorth: "00000000-0000-4000-8000-000000000187",
  relationshipOther: "00000000-0000-4000-8000-000000000188",
  careRecordNorth: "00000000-0000-4000-8000-0000000001c1",
  careRecordOther: "00000000-0000-4000-8000-0000000001c2",
  recordVersionNorth: "00000000-0000-4000-8000-0000000001c3",
  recordVersionOther: "00000000-0000-4000-8000-0000000001c4",
  recordStandardNorth: "00000000-0000-4000-8000-0000000001c5",
  recordStandardOther: "00000000-0000-4000-8000-0000000001c6",
  notificationNorth: "00000000-0000-4000-8000-0000000001c7",
  notificationOther: "00000000-0000-4000-8000-0000000001c8",
  staffTaskNorth: "00000000-0000-4000-8000-0000000001c9",
  staffTaskOther: "00000000-0000-4000-8000-0000000001ca",
  frameworkA: "00000000-0000-4000-8000-000000000e01",
  frameworkB: "00000000-0000-4000-8000-000000000e02",
  regulationA: "00000000-0000-4000-8000-000000000e03",
  regulationB: "00000000-0000-4000-8000-000000000e04",
  qualityA: "00000000-0000-4000-8000-000000000e05",
  qualityB: "00000000-0000-4000-8000-000000000e06",
  areaA: "00000000-0000-4000-8000-000000000e07",
  areaB: "00000000-0000-4000-8000-000000000e08",
  criterionA: "00000000-0000-4000-8000-000000000e09",
  criterionB: "00000000-0000-4000-8000-000000000e0a",
  criterionStandardA: "00000000-0000-4000-8000-000000000e0b",
  criterionStandardB: "00000000-0000-4000-8000-000000000e0c",
  evidenceA: "00000000-0000-4000-8000-000000000e0d",
  evidenceB: "00000000-0000-4000-8000-000000000e0e",
};

const smuggled = {
  tenant: "00000000-0000-4000-8000-000000000191",
  app_user: "00000000-0000-4000-8000-000000000192",
  home: "00000000-0000-4000-8000-000000000193",
  authority: "00000000-0000-4000-8000-000000000194",
  role_assignment: "00000000-0000-4000-8000-000000000195",
  data_sharing_agreement: "00000000-0000-4000-8000-000000000196",
  southAgreement: "00000000-0000-4000-8000-000000000197",
  audit: "00000000-0000-4000-8000-000000000198",
  child: "00000000-0000-4000-8000-000000000199",
  placement: "00000000-0000-4000-8000-00000000019a",
  plan: "00000000-0000-4000-8000-00000000019b",
  relationship: "00000000-0000-4000-8000-00000000019c",
  tenant_data_key: "00000000-0000-4000-8000-00000000019d",
  care_record: "00000000-0000-4000-8000-0000000001d1",
  record_version: "00000000-0000-4000-8000-0000000001d2",
  record_standard: "00000000-0000-4000-8000-0000000001d3",
  notification: "00000000-0000-4000-8000-0000000001d4",
  staff_task: "00000000-0000-4000-8000-0000000001d5",
  staff_member: "00000000-0000-4000-8000-000000000f11",
  qualification: "00000000-0000-4000-8000-000000000f12",
  supervision: "00000000-0000-4000-8000-000000000f13",
  staff_shift: "00000000-0000-4000-8000-000000000f14",
  leave_request: "00000000-0000-4000-8000-000000000f15",
  data_import: "00000000-0000-4000-8000-000000000f16",
  course: "00000000-0000-4000-8000-000000000f31",
  course_package: "00000000-0000-4000-8000-000000000f32",
  course_assignment: "00000000-0000-4000-8000-000000000f33",
  course_attempt: "00000000-0000-4000-8000-000000000f34",
  certificate: "00000000-0000-4000-8000-000000000f35",
  learning_reminder: "00000000-0000-4000-8000-000000000f36",
  qualification_timescale: "00000000-0000-4000-8000-000000000f37",
  rule_pack_version: "00000000-0000-4000-8000-000000000e31",
  rule_run: "00000000-0000-4000-8000-000000000e32",
  rule_result: "00000000-0000-4000-8000-000000000e33",
  compliance_action: "00000000-0000-4000-8000-000000000e34",
  compliance_threshold: "00000000-0000-4000-8000-000000000e43",
  reg44_visit: "00000000-0000-4000-8000-000000000e55",
  reg44_recommendation: "00000000-0000-4000-8000-000000000e56",
  record_embedding: "00000000-0000-4000-8000-000000000e63",
  ai_output: "00000000-0000-4000-8000-000000000e73",
  evidence_pack: "00000000-0000-4000-8000-000000000e86",
  commissioner_request: "00000000-0000-4000-8000-000000000e87",
  api_client: "00000000-0000-4000-8000-000000000e99",
  api_access_token: "00000000-0000-4000-8000-000000000e9a",
  idempotency_key: "00000000-0000-4000-8000-000000000e9b",
  api_rate_bucket: "00000000-0000-4000-8000-000000000e9c",
  webhook_subscription: "00000000-0000-4000-8000-000000000ea5",
  outbox_event: "00000000-0000-4000-8000-000000000ea6",
  mcp_allow: "00000000-0000-4000-8000-000000000eb3",
  email_message: "00000000-0000-4000-8000-000000000ec3",
  framework: "00000000-0000-4000-8000-000000000e11",
  regulation_ref: "00000000-0000-4000-8000-000000000e12",
  quality_standard: "00000000-0000-4000-8000-000000000e13",
  evaluation_area: "00000000-0000-4000-8000-000000000e14",
  criterion: "00000000-0000-4000-8000-000000000e15",
  criterion_standard: "00000000-0000-4000-8000-000000000e16",
  evidence_rule: "00000000-0000-4000-8000-000000000e17",
};

const wideContext: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.userRi,
  role: "responsible_individual",
  homeIds: [],
  authorityId: null,
};

const northCommissioner: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.userNorth,
  role: "commissioner",
  homeIds: [],
  authorityId: ids.authorityNorth,
};

const southCommissioner: RequestContext = {
  tenantId: ids.tenantA,
  userId: ids.userSouth,
  role: "commissioner",
  homeIds: [],
  authorityId: ids.authoritySouth,
};

/** Rows each session is allowed to see. Anything else is a leak. */
const visible = {
  tenant: {
    wide: [ids.tenantA],
    north: [ids.tenantA],
    south: [ids.tenantA],
  },
  app_user: {
    wide: [ids.userNorth, ids.userRi, ids.userSouth, ids.userStaff],
    north: [ids.userNorth],
    south: [ids.userSouth],
  },
  home: {
    wide: [ids.homeA],
    north: [],
    south: [],
  },
  authority: {
    wide: [ids.authorityNorth, ids.authoritySouth],
    north: [ids.authorityNorth],
    south: [ids.authoritySouth],
  },
  role_assignment: {
    wide: [ids.assignmentNorth, ids.assignmentRi, ids.assignmentSouth, ids.assignmentStaff],
    north: [ids.assignmentNorth],
    south: [ids.assignmentSouth],
  },
  data_sharing_agreement: {
    wide: [ids.agreementNorth, ids.agreementSouth],
    north: [ids.agreementNorth],
    south: [ids.agreementSouth],
  },
  audit_event: {
    wide: [ids.auditAdmin, ids.auditHome],
    north: [],
    south: [],
  },
  tenant_data_key: {
    wide: [ids.tenantA],
    north: [ids.tenantA],
    south: [ids.tenantA],
  },
  child: {
    wide: [ids.childNorth],
    north: [ids.childNorth],
    south: [],
  },
  placement: {
    wide: [ids.placementNorth],
    north: [ids.placementNorth],
    south: [],
  },
  plan: {
    wide: [ids.planNorth],
    north: [ids.planNorth],
    south: [],
  },
  relationship: {
    wide: [ids.relationshipNorth],
    north: [ids.relationshipNorth],
    south: [],
  },
  care_record: {
    wide: [ids.careRecordNorth],
    north: [ids.careRecordNorth],
    south: [],
  },
  record_version: {
    wide: [ids.recordVersionNorth],
    north: [ids.recordVersionNorth],
    south: [],
  },
  record_standard: {
    wide: [ids.recordStandardNorth],
    north: [ids.recordStandardNorth],
    south: [],
  },
  notification: {
    wide: [ids.notificationNorth],
    north: [ids.notificationNorth],
    south: [],
  },
  staff_task: {
    wide: [ids.staffTaskNorth],
    // Commissioners have no home scope for staff tasks.
    north: [],
    south: [],
  },
  staff_member: {
    wide: [ids.staffMemberNorth, ids.staffMemberNorthLead],
    north: [],
    south: [],
  },
  qualification: {
    wide: [ids.qualificationNorth],
    north: [],
    south: [],
  },
  supervision: {
    wide: [ids.supervisionNorth],
    north: [],
    south: [],
  },
  staff_shift: {
    wide: [ids.staffShiftNorth],
    north: [],
    south: [],
  },
  leave_request: {
    wide: [ids.leaveRequestNorth],
    north: [],
    south: [],
  },
  data_import: {
    wide: [ids.dataImportNorth],
    north: [],
    south: [],
  },
  course: {
    wide: [ids.courseNorth],
    north: [],
    south: [],
  },
  course_package: {
    wide: [ids.coursePackageNorth],
    north: [],
    south: [],
  },
  course_assignment: {
    wide: [ids.courseAssignmentNorth],
    north: [],
    south: [],
  },
  course_attempt: {
    wide: [ids.courseAttemptNorth],
    north: [],
    south: [],
  },
  certificate: {
    wide: [ids.certificateNorth],
    north: [],
    south: [],
  },
  learning_reminder: {
    wide: [ids.learningReminderNorth],
    north: [],
    south: [],
  },
  qualification_timescale: {
    wide: [ids.timescaleNorth],
    north: [],
    south: [],
  },
  framework: {
    wide: [ids.frameworkA],
    north: [ids.frameworkA],
    south: [ids.frameworkA],
  },
  regulation_ref: {
    wide: [ids.regulationA],
    north: [ids.regulationA],
    south: [ids.regulationA],
  },
  quality_standard: {
    wide: [ids.qualityA],
    north: [ids.qualityA],
    south: [ids.qualityA],
  },
  evaluation_area: {
    wide: [ids.areaA],
    north: [ids.areaA],
    south: [ids.areaA],
  },
  criterion: {
    wide: [ids.criterionA],
    north: [ids.criterionA],
    south: [ids.criterionA],
  },
  criterion_standard: {
    wide: [ids.criterionStandardA],
    north: [ids.criterionStandardA],
    south: [ids.criterionStandardA],
  },
  evidence_rule: {
    wide: [ids.evidenceA],
    north: [ids.evidenceA],
    south: [ids.evidenceA],
  },
  rule_pack_version: {
    wide: [ids.rulePackNorth],
    north: [ids.rulePackNorth],
    south: [ids.rulePackNorth],
  },
  rule_run: {
    wide: [ids.ruleRunNorth],
    north: [],
    south: [],
  },
  rule_result: {
    wide: [ids.ruleResultNorth],
    north: [],
    south: [],
  },
  compliance_action: {
    wide: [ids.complianceActionNorth],
    north: [],
    south: [],
  },
  compliance_threshold: {
    wide: [ids.thresholdNorth],
    north: [],
    south: [],
  },
  reg44_visit: {
    wide: [ids.reg44VisitNorth],
    north: [],
    south: [],
  },
  reg44_recommendation: {
    wide: [ids.reg44RecommendationNorth],
    north: [],
    south: [],
  },
  record_embedding: {
    wide: [ids.embeddingNorth],
    north: [],
    south: [],
  },
  ai_output: {
    wide: [ids.aiOutputNorth],
    north: [],
    south: [],
  },
  evidence_pack: {
    wide: [ids.evidencePackApproved, ids.evidencePackDraft],
    north: [ids.evidencePackApproved],
    south: [],
  },
  commissioner_request: {
    wide: [ids.commissionerRequestNorth],
    north: [ids.commissionerRequestNorth],
    south: [],
  },
  api_client: {
    wide: [ids.apiClientNorth],
    north: [],
    south: [],
  },
  api_access_token: {
    wide: [ids.apiTokenNorth],
    north: [],
    south: [],
  },
  idempotency_key: {
    wide: [ids.idempotencyNorth],
    north: [],
    south: [],
  },
  api_rate_bucket: {
    wide: [ids.rateNorth],
    north: [],
    south: [],
  },
  webhook_subscription: {
    wide: [ids.webhookNorth],
    north: [],
    south: [],
  },
  outbox_event: {
    wide: [ids.outboxNorth],
    north: [],
    south: [],
  },
  mcp_allow: {
    wide: [ids.mcpAllowNorth],
    north: [],
    south: [],
  },
  email_message: {
    wide: [ids.emailNorth],
    north: [],
    south: [],
  },
} as const;

const opaque = Buffer.from("opaque-fixture-not-plaintext");

describe("isolation harness", () => {
  it("rejects a table name that is not an identifier", () => {
    expect(quoteIdentifier("home")).toBe('"home"');
    expect(() => quoteIdentifier("home;drop")).toThrow("identifier");
  });

  it("names tables the database protects and the harness does not", () => {
    expect(missingCoverage(["home", "child"], ["home"])).toEqual(["child"]);
    expect(missingCoverage(["home"], ["home"])).toEqual([]);
  });
});

describe("isolation attempts", () => {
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
    await deleteFixtures(owner);
    const validFrom = "2026-01-01T00:00:00.000Z";
    await owner.query(
      `INSERT INTO tenant (id, tenant_id, name, plan) VALUES
        ($1, $1, 'North Tenant', 'starter'),
        ($2, $2, 'Other Tenant', 'starter')`,
      [ids.tenantA, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO app_user (id, tenant_id, email, name, status) VALUES
        ($1, $8, 'riley.wide@example.test', 'Riley Wide', 'active'),
        ($2, $8, 'casey.north@example.test', 'Casey North', 'active'),
        ($3, $8, 'casey.south@example.test', 'Casey South', 'active'),
        ($4, $8, 'sam.staff@example.test', 'Sam Staff', 'active'),
        ($5, $9, 'jordan.other@example.test', 'Jordan Other', 'active'),
        ($6, $9, 'alex.other@example.test', 'Alex Other', 'active'),
        ($7, $9, 'spare.other@example.test', 'Spare Other', 'active')`,
      [
        ids.userRi,
        ids.userNorth,
        ids.userSouth,
        ids.userStaff,
        ids.userOther,
        ids.userOtherStaff,
        ids.userSpareB,
        ids.tenantA,
        ids.tenantB,
      ],
    );
    await owner.query(
      `INSERT INTO home (id, tenant_id, name, capacity) VALUES
        ($1, $3, 'North House', 2),
        ($2, $4, 'Other House', 2)`,
      [ids.homeA, ids.homeB, ids.tenantA, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO authority (id, tenant_id, name, la_code) VALUES
        ($1, $4, 'North Council', 'N01'),
        ($2, $4, 'South Council', 'S01'),
        ($3, $5, 'Other Council', 'O01')`,
      [ids.authorityNorth, ids.authoritySouth, ids.authorityOther, ids.tenantA, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO role_assignment (id, tenant_id, user_id, role, scope_type, scope_id, valid_from) VALUES
        ($1, $7, $8, 'responsible_individual', 'tenant', $7, $13),
        ($2, $7, $9, 'commissioner', 'authority', $14, $13),
        ($3, $7, $10, 'commissioner', 'authority', $15, $13),
        ($4, $7, $11, 'registered_manager', 'home', $16, $13),
        ($5, $17, $12, 'responsible_individual', 'tenant', $17, $13),
        ($6, $17, $18, 'registered_manager', 'home', $19, $13)`,
      [
        ids.assignmentRi,
        ids.assignmentNorth,
        ids.assignmentSouth,
        ids.assignmentStaff,
        ids.assignmentOther,
        ids.assignmentOtherStaff,
        ids.tenantA,
        ids.userRi,
        ids.userNorth,
        ids.userSouth,
        ids.userStaff,
        ids.userOther,
        validFrom,
        ids.authorityNorth,
        ids.authoritySouth,
        ids.homeA,
        ids.tenantB,
        ids.userOtherStaff,
        ids.homeB,
      ],
    );
    await owner.query(
      `INSERT INTO data_sharing_agreement (id, tenant_id, authority_id, signed_at) VALUES
        ($1, $4, $5, $7),
        ($2, $4, $6, $7),
        ($3, $8, $9, $7)`,
      [
        ids.agreementNorth,
        ids.agreementSouth,
        ids.agreementOther,
        ids.tenantA,
        ids.authorityNorth,
        ids.authoritySouth,
        validFrom,
        ids.tenantB,
        ids.authorityOther,
      ],
    );
    await owner.query(
      `INSERT INTO audit_event
        (id, tenant_id, actor_id, actor_type, action, object_type, object_id, home_id)
       VALUES
        ($1, $4, $5, 'user', 'read', 'home', $6, $6),
        ($2, $4, $5, 'user', 'write', 'tenant', $4, NULL),
        ($3, $7, $8, 'user', 'read', 'home', $9, $9)`,
      [
        ids.auditHome,
        ids.auditAdmin,
        ids.auditOther,
        ids.tenantA,
        ids.userRi,
        ids.homeA,
        ids.tenantB,
        ids.userOther,
        ids.homeB,
      ],
    );
    await owner.query(
      `INSERT INTO tenant_data_key (tenant_id, key_version, wrapped_data_key, wrapped_blind_key) VALUES
        ($1, 1, $3, $3),
        ($2, 1, $3, $3)`,
      [ids.tenantA, ids.tenantB, opaque],
    );
    await owner.query(
      `INSERT INTO child (
        id, tenant_id, home_id, pseudonymous_id,
        legal_name_enc, legal_name_blind, preferred_name_enc, preferred_name_blind,
        dob_enc, dob_blind, legal_status, admitted_at
      ) VALUES
        ($1, $3, $5, 'YP-NORTH', $7, $7, $7, $7, $7, $7, 'looked_after', $8),
        ($2, $4, $6, 'YP-OTHER', $7, $7, $7, $7, $7, $7, 'looked_after', $8)`,
      [
        ids.childNorth,
        ids.childOther,
        ids.tenantA,
        ids.tenantB,
        ids.homeA,
        ids.homeB,
        opaque,
        validFrom,
      ],
    );
    await owner.query(
      `INSERT INTO placement (id, tenant_id, child_id, authority_id, started_at) VALUES
        ($1, $3, $5, $7, $9),
        ($2, $4, $6, $8, $9)`,
      [
        ids.placementNorth,
        ids.placementOther,
        ids.tenantA,
        ids.tenantB,
        ids.childNorth,
        ids.childOther,
        ids.authorityNorth,
        ids.authorityOther,
        validFrom,
      ],
    );
    await owner.query(
      `INSERT INTO plan (id, tenant_id, child_id, type, version, document) VALUES
        ($1, $3, $5, 'care', 1, 'North plan'),
        ($2, $4, $6, 'care', 1, 'Other plan')`,
      [ids.planNorth, ids.planOther, ids.tenantA, ids.tenantB, ids.childNorth, ids.childOther],
    );
    await owner.query(
      `INSERT INTO relationship (
        id, tenant_id, child_id, person_name_enc, person_name_blind, relationship
      ) VALUES
        ($1, $3, $5, $7, $7, 'grandmother'),
        ($2, $4, $6, $7, $7, 'uncle')`,
      [
        ids.relationshipNorth,
        ids.relationshipOther,
        ids.tenantA,
        ids.tenantB,
        ids.childNorth,
        ids.childOther,
        opaque,
      ],
    );
    await owner.query(
      `INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version
      ) VALUES
        ($1, $3, $5, $7, $9, 'daily_log', 'draft', $11, 0),
        ($2, $4, $6, $8, $10, 'daily_log', 'draft', $11, 0)`,
      [
        ids.careRecordNorth,
        ids.careRecordOther,
        ids.tenantA,
        ids.tenantB,
        ids.childNorth,
        ids.childOther,
        ids.homeA,
        ids.homeB,
        ids.userRi,
        ids.userOther,
        validFrom,
      ],
    );
    await owner.query(
      `INSERT INTO record_standard (id, tenant_id, record_id, standard_code) VALUES
        ($1, $3, $5, 'QS1'),
        ($2, $4, $6, 'QS1')`,
      [
        ids.recordStandardNorth,
        ids.recordStandardOther,
        ids.tenantA,
        ids.tenantB,
        ids.careRecordNorth,
        ids.careRecordOther,
      ],
    );
    await owner.query(
      `INSERT INTO record_version (id, tenant_id, record_id, version, body) VALUES
        ($1, $3, $5, 1, '{"what_happened":"North log"}'::jsonb),
        ($2, $4, $6, 1, '{"what_happened":"Other log"}'::jsonb)`,
      [
        ids.recordVersionNorth,
        ids.recordVersionOther,
        ids.tenantA,
        ids.tenantB,
        ids.careRecordNorth,
        ids.careRecordOther,
      ],
    );
    await owner.query(
      `UPDATE care_record
       SET status = 'signed', signed_at = $2::timestamptz, signed_by = author_id, current_version = 1
       WHERE id = ANY($1::uuid[])`,
      [[ids.careRecordNorth, ids.careRecordOther], validFrom],
    );
    await owner.query(
      `INSERT INTO notification (
        id, tenant_id, record_id, recipient, method, sent_at, notes, created_by
      ) VALUES
        ($1, $3, $5, 'ofsted', 'portal', $7::timestamptz, 'North Reg 40', $8),
        ($2, $4, $6, 'ofsted', 'portal', $7::timestamptz, 'Other Reg 40', $9)`,
      [
        ids.notificationNorth,
        ids.notificationOther,
        ids.tenantA,
        ids.tenantB,
        ids.careRecordNorth,
        ids.careRecordOther,
        validFrom,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO staff_task (
        id, tenant_id, home_id, owner_user_id, child_id, title, source, priority, status, created_by
      ) VALUES
        ($1, $3, $5, $7, $9, 'North task', 'manual', 'medium', 'open', $7),
        ($2, $4, $6, $8, $10, 'Other task', 'manual', 'medium', 'open', $8)`,
      [
        ids.staffTaskNorth,
        ids.staffTaskOther,
        ids.tenantA,
        ids.tenantB,
        ids.homeA,
        ids.homeB,
        ids.userRi,
        ids.userOther,
        ids.childNorth,
        ids.childOther,
      ],
    );
    await owner.query(
      `INSERT INTO staff_member (
        id, tenant_id, user_id, role, home_ids, start_date, dbs_issue_date, dbs_update_service, created_by
      ) VALUES
        ($1, $5, $7, 'responsible_individual', ARRAY[$9::uuid], '2024-01-01', '2025-06-01', true, $7),
        ($2, $5, $8, 'registered_manager', ARRAY[$9::uuid], '2024-02-01', '2025-06-01', true, $8),
        ($3, $6, $10, 'responsible_individual', ARRAY[$11::uuid], '2024-01-01', '2025-06-01', false, $10),
        ($4, $6, $12, 'registered_manager', ARRAY[$11::uuid], '2024-03-01', '2025-06-01', false, $12)`,
      [
        ids.staffMemberNorth,
        ids.staffMemberNorthLead,
        ids.staffMemberOther,
        ids.staffMemberOtherLead,
        ids.tenantA,
        ids.tenantB,
        ids.userRi,
        ids.userStaff,
        ids.homeA,
        ids.userOther,
        ids.homeB,
        ids.userOtherStaff,
      ],
    );
    await owner.query(
      `INSERT INTO qualification (
        id, tenant_id, staff_id, type, status, due_by, created_by
      ) VALUES
        ($1, $3, $5, 'L3', 'in_progress', '2027-01-01', $7),
        ($2, $4, $6, 'L3', 'in_progress', '2027-01-01', $8)`,
      [
        ids.qualificationNorth,
        ids.qualificationOther,
        ids.tenantA,
        ids.tenantB,
        ids.staffMemberNorth,
        ids.staffMemberOther,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO supervision (
        id, tenant_id, staff_id, supervisor_id, next_due, created_by
      ) VALUES
        ($1, $3, $5, $7, '2026-12-01', $9),
        ($2, $4, $6, $8, '2026-12-01', $10)`,
      [
        ids.supervisionNorth,
        ids.supervisionOther,
        ids.tenantA,
        ids.tenantB,
        ids.staffMemberNorth,
        ids.staffMemberOther,
        ids.staffMemberNorthLead,
        ids.staffMemberOtherLead,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO staff_shift (
        id, tenant_id, home_id, staff_id, starts_at, ends_at, source, created_by
      ) VALUES
        ($1, $3, $5, $7, $9::timestamptz, $9::timestamptz + interval '8 hours', 'manual', $11),
        ($2, $4, $6, $8, $10::timestamptz, $10::timestamptz + interval '8 hours', 'manual', $12)`,
      [
        ids.staffShiftNorth,
        ids.staffShiftOther,
        ids.tenantA,
        ids.tenantB,
        ids.homeA,
        ids.homeB,
        ids.staffMemberNorth,
        ids.staffMemberOther,
        validFrom,
        validFrom,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO leave_request (
        id, tenant_id, staff_id, starts_on, ends_on, status, reason, created_by
      ) VALUES
        ($1, $3, $5, '2026-12-20', '2026-12-22', 'submitted', 'Annual leave', $7),
        ($2, $4, $6, '2026-12-20', '2026-12-22', 'submitted', 'Annual leave', $8)`,
      [
        ids.leaveRequestNorth,
        ids.leaveRequestOther,
        ids.tenantA,
        ids.tenantB,
        ids.staffMemberNorth,
        ids.staffMemberOther,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO data_import (
        id, tenant_id, type, status, file_name, report, staged_rows, created_by
      ) VALUES
        ($1, $3, 'staff', 'validated', 'north.csv', '{"accepted":1,"rejected":0,"rows":[],"summary":"ok"}'::jsonb, '[]'::jsonb, $5),
        ($2, $4, 'staff', 'validated', 'other.csv', '{"accepted":1,"rejected":0,"rows":[],"summary":"ok"}'::jsonb, '[]'::jsonb, $6)`,
      [
        ids.dataImportNorth,
        ids.dataImportOther,
        ids.tenantA,
        ids.tenantB,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO course (
        id, tenant_id, title, category, mandatory_for_roles, refresher_months, provider, status, created_by
      ) VALUES
        ($1, $3, 'Safeguarding basics', 'safeguarding', ARRAY['residential_support_worker'], 12, 'Inkfish Academy', 'active', $5),
        ($2, $4, 'Other safeguarding', 'safeguarding', ARRAY['residential_support_worker'], 12, 'Other Academy', 'active', $6)`,
      [
        ids.courseNorth,
        ids.courseOther,
        ids.tenantA,
        ids.tenantB,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO course_package (
        id, tenant_id, course_id, scorm_version, manifest, s3_prefix, validated_at, created_by
      ) VALUES
        ($1, $3, $5, '1.2', '{}'::jsonb, 'tenants/a/courses/north', $7::timestamptz, $8),
        ($2, $4, $6, '2004', '{}'::jsonb, 'tenants/b/courses/other', $7::timestamptz, $9)`,
      [
        ids.coursePackageNorth,
        ids.coursePackageOther,
        ids.tenantA,
        ids.tenantB,
        ids.courseNorth,
        ids.courseOther,
        validFrom,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO course_assignment (
        id, tenant_id, course_id, assignee_type, assignee_user_id, due_at, assigned_by, reason, created_by
      ) VALUES
        ($1, $3, $5, 'user', $7, $9::timestamptz, $10, 'Induction', $10),
        ($2, $4, $6, 'user', $8, $9::timestamptz, $11, 'Induction', $11)`,
      [
        ids.courseAssignmentNorth,
        ids.courseAssignmentOther,
        ids.tenantA,
        ids.tenantB,
        ids.courseNorth,
        ids.courseOther,
        ids.userStaff,
        ids.userOtherStaff,
        validFrom,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO course_attempt (
        id, tenant_id, assignment_id, package_id, user_id, cmi_data, completion_status, success_status, score, started_at, created_by
      ) VALUES
        ($1, $3, $5, $7, $9, '{}'::jsonb, 'incomplete', 'unknown', NULL, $11::timestamptz, $9),
        ($2, $4, $6, $8, $10, '{}'::jsonb, 'incomplete', 'unknown', NULL, $11::timestamptz, $10)`,
      [
        ids.courseAttemptNorth,
        ids.courseAttemptOther,
        ids.tenantA,
        ids.tenantB,
        ids.courseAssignmentNorth,
        ids.courseAssignmentOther,
        ids.coursePackageNorth,
        ids.coursePackageOther,
        ids.userStaff,
        ids.userOtherStaff,
        validFrom,
      ],
    );
    await owner.query(
      `INSERT INTO certificate (
        id, tenant_id, attempt_id, issued_at, expires_at, file_key, created_by
      ) VALUES
        ($1, $3, $5, $7::timestamptz, $7::timestamptz + interval '1 year', 'tenants/a/certs/north.pdf', $8),
        ($2, $4, $6, $7::timestamptz, $7::timestamptz + interval '1 year', 'tenants/b/certs/other.pdf', $9)`,
      [
        ids.certificateNorth,
        ids.certificateOther,
        ids.tenantA,
        ids.tenantB,
        ids.courseAttemptNorth,
        ids.courseAttemptOther,
        validFrom,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO learning_reminder (
        id, tenant_id, assignment_id, user_id, channel, kind
      ) VALUES
        ($1, $3, $5, $7, 'in_app', 'assigned'),
        ($2, $4, $6, $8, 'in_app', 'assigned')`,
      [
        ids.learningReminderNorth,
        ids.learningReminderOther,
        ids.tenantA,
        ids.tenantB,
        ids.courseAssignmentNorth,
        ids.courseAssignmentOther,
        ids.userStaff,
        ids.userOtherStaff,
      ],
    );
    await owner.query(
      `INSERT INTO qualification_timescale (
        id, tenant_id, qualification_type, within_months, regulation_code, title, verified, created_by
      ) VALUES
        ($1, $3, 'L3', 24, 'CHR-2015-32', 'Level 3 Diploma for Residential Childcare', false, $5),
        ($2, $4, 'L3', 24, 'CHR-2015-32', 'Level 3 Diploma for Residential Childcare', false, $6)`,
      [
        ids.timescaleNorth,
        ids.timescaleOther,
        ids.tenantA,
        ids.tenantB,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO rule_pack_version (
        id, tenant_id, pack_id, version, git_sha, approved_by, approved_at, created_by
      ) VALUES
        ($1, $3, 'sccif-2015', '0.0.0', 'abc1234', $5, $7::timestamptz, $5),
        ($2, $4, 'sccif-2015', '0.0.0', 'abc1234', $6, $7::timestamptz, $6)`,
      [
        ids.rulePackNorth,
        ids.rulePackOther,
        ids.tenantA,
        ids.tenantB,
        ids.userRi,
        ids.userOther,
        validFrom,
      ],
    );
    await owner.query(
      `INSERT INTO rule_run (
        id, tenant_id, pack_version_id, trigger, started_at, finished_at, created_by
      ) VALUES
        ($1, $3, $5, 'nightly', $7::timestamptz, $7::timestamptz, $8),
        ($2, $4, $6, 'nightly', $7::timestamptz, $7::timestamptz, $9)`,
      [
        ids.ruleRunNorth,
        ids.ruleRunOther,
        ids.tenantA,
        ids.tenantB,
        ids.rulePackNorth,
        ids.rulePackOther,
        validFrom,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO rule_result (
        id, tenant_id, run_id, rule_code, regulation_reference, scope_type, scope_id, home_id,
        status, explanation, evidence_record_ids, created_by
      ) VALUES
        ($1, $3, $5, 'QS1-DAILY-LOG', 'CHR-2015-6', 'home', $7, $7, 'amber', 'A daily log is missing.', '{}', $9),
        ($2, $4, $6, 'QS1-DAILY-LOG', 'CHR-2015-6', 'home', $8, $8, 'amber', 'A daily log is missing.', '{}', $10)`,
      [
        ids.ruleResultNorth,
        ids.ruleResultOther,
        ids.tenantA,
        ids.tenantB,
        ids.ruleRunNorth,
        ids.ruleRunOther,
        ids.homeA,
        ids.homeB,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO compliance_action (
        id, tenant_id, home_id, source, source_id, owner_id, due_at, status, created_by
      ) VALUES
        ($1, $3, $5, 'rule_result', $7, $9, $11::timestamptz, 'open', $9),
        ($2, $4, $6, 'rule_result', $8, $10, $11::timestamptz, 'open', $10)`,
      [
        ids.complianceActionNorth,
        ids.complianceActionOther,
        ids.tenantA,
        ids.tenantB,
        ids.homeA,
        ids.homeB,
        ids.ruleResultNorth,
        ids.ruleResultOther,
        ids.userRi,
        ids.userOther,
        validFrom,
      ],
    );
    await owner.query(
      `INSERT INTO compliance_threshold (
        id, tenant_id, code, label, value_int, unit, created_by
      ) VALUES
        ($1, $3, 'missing_episodes', 'Missing episodes before a notification', 3, 'count', $5),
        ($2, $4, 'missing_episodes', 'Missing episodes before a notification', 3, 'count', $6)`,
      [ids.thresholdNorth, ids.thresholdOther, ids.tenantA, ids.tenantB, ids.userRi, ids.userOther],
    );
    await owner.query(
      `INSERT INTO reg44_visit (
        id, tenant_id, home_id, visited_on, visitor_name, visit_type,
        children_spoken_to, children_living_there, report_received_on, created_by
      ) VALUES
        ($1, $3, $5, '2026-11-12', 'Pat Ellis', 'unannounced', 1, 1, '2026-11-18', $7),
        ($2, $4, $6, '2026-11-12', 'Pat Ellis', 'unannounced', 1, 1, '2026-11-18', $8)`,
      [
        ids.reg44VisitNorth,
        ids.reg44VisitOther,
        ids.tenantA,
        ids.tenantB,
        ids.homeA,
        ids.homeB,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO reg44_recommendation (
        id, tenant_id, visit_id, home_id, body, standard_code, owner_id, due_on, status, created_by
      ) VALUES
        ($1, $3, $5, $7, 'Record a fire drill', 'QS7', $9, '2026-12-01', 'open', $9),
        ($2, $4, $6, $8, 'Record a fire drill', 'QS7', $10, '2026-12-01', 'open', $10)`,
      [
        ids.reg44RecommendationNorth,
        ids.reg44RecommendationOther,
        ids.tenantA,
        ids.tenantB,
        ids.reg44VisitNorth,
        ids.reg44VisitOther,
        ids.homeA,
        ids.homeB,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO record_embedding (
        id, tenant_id, record_id, home_id, child_id, model_id, embedding, created_by
      ) VALUES
        ($1, $3, $5, $7, $9, 'stub-v1', '[0,0,0,0,0,0,0,1]'::vector, $11),
        ($2, $4, $6, $8, $10, 'stub-v1', '[0,0,0,0,0,0,0,1]'::vector, $12)`,
      [
        ids.embeddingNorth,
        ids.embeddingOther,
        ids.tenantA,
        ids.tenantB,
        ids.careRecordNorth,
        ids.careRecordOther,
        ids.homeA,
        ids.homeB,
        ids.childNorth,
        ids.childOther,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO ai_output (
        id, tenant_id, home_id, output_type, prompt_version, model_id, output_text, status, created_by
      ) VALUES
        ($1, $3, $5, 'note', 'system-v1', 'stub', 'Not recorded.', 'draft', $7),
        ($2, $4, $6, 'note', 'system-v1', 'stub', 'Not recorded.', 'draft', $8)`,
      [
        ids.aiOutputNorth,
        ids.aiOutputOther,
        ids.tenantA,
        ids.tenantB,
        ids.homeA,
        ids.homeB,
        ids.userRi,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO evidence_pack (
        id, tenant_id, child_id, period_start, period_end, contents, status,
        approved_by, approved_at, shared_with_authority_id, created_by
      ) VALUES
        ($1, $4, $6, '2026-06-01', '2026-11-30', '[]'::jsonb, 'approved', $8, '2026-12-01T09:00:00Z', $10, $8),
        ($2, $4, $6, '2026-06-01', '2026-11-30', '[]'::jsonb, 'draft', NULL, NULL, NULL, $8),
        ($3, $5, $7, '2026-06-01', '2026-11-30', '[]'::jsonb, 'approved', $9, '2026-12-01T09:00:00Z', $11, $9)`,
      [
        ids.evidencePackApproved,
        ids.evidencePackDraft,
        ids.evidencePackOther,
        ids.tenantA,
        ids.tenantB,
        ids.childNorth,
        ids.childOther,
        ids.userRi,
        ids.userOther,
        ids.authorityNorth,
        ids.authorityOther,
      ],
    );
    await owner.query(
      `INSERT INTO commissioner_request (
        id, tenant_id, evidence_pack_id, authority_id, author_id, message, status, created_by
      ) VALUES
        ($1, $3, $5, $7, $9, 'Please confirm the pack is the agreed set.', 'open', $9),
        ($2, $4, $6, $8, $10, 'Please confirm the pack is the agreed set.', 'open', $10)`,
      [
        ids.commissionerRequestNorth,
        ids.commissionerRequestOther,
        ids.tenantA,
        ids.tenantB,
        ids.evidencePackApproved,
        ids.evidencePackOther,
        ids.authorityNorth,
        ids.authorityOther,
        ids.userNorth,
        ids.userOther,
      ],
    );
    await owner.query(
      `INSERT INTO api_client (id, tenant_id, name, client_key, secret_hash, scopes, created_by) VALUES
        ($1, $3, 'North client', 'ink_north_fixture', 'hash-north', ARRAY['homes:read'], $5),
        ($2, $4, 'Other client', 'ink_other_fixture', 'hash-other', ARRAY['homes:read'], $6)`,
      [ids.apiClientNorth, ids.apiClientOther, ids.tenantA, ids.tenantB, ids.userRi, ids.userOther],
    );
    await owner.query(
      `INSERT INTO api_access_token (id, tenant_id, api_client_id, token_hash, expires_at) VALUES
        ($1, $3, $5, 'token-hash-north', now() + interval '15 minutes'),
        ($2, $4, $6, 'token-hash-other', now() + interval '15 minutes')`,
      [ids.apiTokenNorth, ids.apiTokenOther, ids.tenantA, ids.tenantB, ids.apiClientNorth, ids.apiClientOther],
    );
    await owner.query(
      `INSERT INTO idempotency_key (id, tenant_id, api_client_id, idempotency_key, request_hash, status_code, response) VALUES
        ($1, $3, $5, 'fixture-key-north', 'hash', 200, '{}'::jsonb),
        ($2, $4, $6, 'fixture-key-other', 'hash', 200, '{}'::jsonb)`,
      [ids.idempotencyNorth, ids.idempotencyOther, ids.tenantA, ids.tenantB, ids.apiClientNorth, ids.apiClientOther],
    );
    await owner.query(
      `INSERT INTO api_rate_bucket (id, tenant_id, api_client_id, window_start, hits) VALUES
        ($1, $3, $5, now(), 1),
        ($2, $4, $6, now(), 1)`,
      [ids.rateNorth, ids.rateOther, ids.tenantA, ids.tenantB, ids.apiClientNorth, ids.apiClientOther],
    );
    await owner.query(
      `INSERT INTO webhook_subscription (id, tenant_id, url, events, secret, created_by) VALUES
        ($1, $3, 'https://north.example.test/hook', ARRAY['record.signed'], 'north-secret', $5),
        ($2, $4, 'https://other.example.test/hook', ARRAY['record.signed'], 'other-secret', $6)`,
      [ids.webhookNorth, ids.webhookOther, ids.tenantA, ids.tenantB, ids.userRi, ids.userOther],
    );
    await owner.query(
      `INSERT INTO outbox_event (id, tenant_id, event_type, payload) VALUES
        ($1, $3, 'record.signed', '{"recordId":"00000000-0000-4000-8000-0000000001c1"}'::jsonb),
        ($2, $4, 'record.signed', '{"recordId":"00000000-0000-4000-8000-0000000001c2"}'::jsonb)`,
      [ids.outboxNorth, ids.outboxOther, ids.tenantA, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO mcp_allow (id, tenant_id, client_key, created_by) VALUES
        ($1, $3, 'ink_north_fixture', $5),
        ($2, $4, 'ink_other_fixture', $6)`,
      [ids.mcpAllowNorth, ids.mcpAllowOther, ids.tenantA, ids.tenantB, ids.userRi, ids.userOther],
    );
    await owner.query(
      `INSERT INTO email_message (id, tenant_id, to_address, subject, body, created_by) VALUES
        ($1, $3, 'ri@example.test', 'Training is due', 'A course is due this month.', $5),
        ($2, $4, 'other@example.test', 'Training is due', 'A course is due this month.', $6)`,
      [ids.emailNorth, ids.emailOther, ids.tenantA, ids.tenantB, ids.userRi, ids.userOther],
    );
    await owner.query(
      `INSERT INTO framework (id, tenant_id, code, version, title, status, effective_from) VALUES
        ($1, $3, 'TEST-FW', 1, 'North framework', 'active', '2026-04-01'),
        ($2, $4, 'TEST-FW', 1, 'Other framework', 'active', '2026-04-01')`,
      [ids.frameworkA, ids.frameworkB, ids.tenantA, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO regulation_ref (id, tenant_id, code, title, verified) VALUES
        ($1, $3, 'CHR-2015-6', 'Regulation 6', true),
        ($2, $4, 'CHR-2015-6', 'Regulation 6', true)`,
      [ids.regulationA, ids.regulationB, ids.tenantA, ids.tenantB],
    );
    await owner.query(
      `INSERT INTO quality_standard (id, tenant_id, framework_id, code, title, regulation_ref_id) VALUES
        ($1, $3, $5, 'QS1', 'Quality and purpose of care', $7),
        ($2, $4, $6, 'QS1', 'Quality and purpose of care', $8)`,
      [
        ids.qualityA,
        ids.qualityB,
        ids.tenantA,
        ids.tenantB,
        ids.frameworkA,
        ids.frameworkB,
        ids.regulationA,
        ids.regulationB,
      ],
    );
    await owner.query(
      `INSERT INTO evaluation_area (id, tenant_id, framework_id, code, title) VALUES
        ($1, $3, $5, 'QS1', 'Quality and purpose of care'),
        ($2, $4, $6, 'QS1', 'Quality and purpose of care')`,
      [ids.areaA, ids.areaB, ids.tenantA, ids.tenantB, ids.frameworkA, ids.frameworkB],
    );
    await owner.query(
      `INSERT INTO criterion (id, tenant_id, area_id, statement, grade_level) VALUES
        ($1, $3, $5, 'Each child has a daily log every day.', 'expected'),
        ($2, $4, $6, 'Each child has a daily log every day.', 'expected')`,
      [ids.criterionA, ids.criterionB, ids.tenantA, ids.tenantB, ids.areaA, ids.areaB],
    );
    await owner.query(
      `INSERT INTO criterion_standard (id, tenant_id, criterion_id, quality_standard_id) VALUES
        ($1, $3, $5, $7),
        ($2, $4, $6, $8)`,
      [
        ids.criterionStandardA,
        ids.criterionStandardB,
        ids.tenantA,
        ids.tenantB,
        ids.criterionA,
        ids.criterionB,
        ids.qualityA,
        ids.qualityB,
      ],
    );
    await owner.query(
      `INSERT INTO evidence_rule (
        id, tenant_id, framework_id, criterion_id, rule_code, description, record_types, scope
      ) VALUES
        ($1, $3, $5, $7, 'QS1-MVP-1', 'Each child has a daily log every day.', ARRAY['daily_log'], 'child'),
        ($2, $4, $6, $8, 'QS1-MVP-1', 'Each child has a daily log every day.', ARRAY['daily_log'], 'child')`,
      [
        ids.evidenceA,
        ids.evidenceB,
        ids.tenantA,
        ids.tenantB,
        ids.frameworkA,
        ids.frameworkB,
        ids.criterionA,
        ids.criterionB,
      ],
    );
  }, 120_000);

  afterAll(async () => {
    await closeRequestContext();
    await deleteFixtures(owner);
    await owner.end();
  });

  it("covers every table that forces row-level security", async () => {
    const discovered = await forcedTables(owner);
    const covered = Object.keys(visible);
    expect(missingCoverage(discovered, covered)).toEqual([]);
    expect(missingCoverage(covered, discovered)).toEqual([]);
  });

  it("shows a responsible individual only their own tenant", async () => {
    await expectVisible(wideContext, "wide");
  }, 30_000);

  it("shows each commissioner only their own authority", async () => {
    await expectVisible(northCommissioner, "north");
    await expectVisible(southCommissioner, "south");
  }, 30_000);

  it("rejects a write into another tenant on every protected table", async () => {
    const validFrom = "2026-01-01T00:00:00.000Z";
    const writes: Record<string, Prisma.Sql> = {
      tenant: Prisma.sql`INSERT INTO tenant (id, tenant_id, name, plan)
        VALUES (${smuggled.tenant}::uuid, ${smuggled.tenant}::uuid, 'Smuggled Tenant', 'starter')`,
      app_user: Prisma.sql`INSERT INTO app_user (id, tenant_id, email, name)
        VALUES (${smuggled.app_user}::uuid, ${ids.tenantB}::uuid, 'smuggled@example.test', 'Smuggled Person')`,
      home: Prisma.sql`INSERT INTO home (id, tenant_id, name, capacity)
        VALUES (${smuggled.home}::uuid, ${ids.tenantB}::uuid, 'Smuggled House', 1)`,
      authority: Prisma.sql`INSERT INTO authority (id, tenant_id, name, la_code)
        VALUES (${smuggled.authority}::uuid, ${ids.tenantB}::uuid, 'Smuggled Council', 'S99')`,
      role_assignment: Prisma.sql`INSERT INTO role_assignment
        (id, tenant_id, user_id, role, scope_type, scope_id, valid_from)
        VALUES (
          ${smuggled.role_assignment}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.userOther}::uuid,
          'responsible_individual',
          'tenant',
          ${ids.tenantB}::uuid,
          ${validFrom}::timestamptz
        )`,
      data_sharing_agreement: Prisma.sql`INSERT INTO data_sharing_agreement (id, tenant_id, authority_id)
        VALUES (${smuggled.data_sharing_agreement}::uuid, ${ids.tenantB}::uuid, ${ids.authorityOther}::uuid)`,
      audit_event: Prisma.sql`INSERT INTO audit_event
        (id, tenant_id, actor_id, actor_type, action, object_type, object_id, home_id)
        VALUES (
          ${smuggled.audit}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.userRi}::uuid,
          'user',
          'read',
          'home',
          ${ids.homeB}::uuid,
          ${ids.homeB}::uuid
        )`,
      tenant_data_key: Prisma.sql`INSERT INTO tenant_data_key
        (tenant_id, key_version, wrapped_data_key, wrapped_blind_key)
        VALUES (${ids.tenantB}::uuid, 1, ${opaque}, ${opaque})`,
      child: Prisma.sql`INSERT INTO child (
          id, tenant_id, home_id, pseudonymous_id,
          legal_name_enc, legal_name_blind, preferred_name_enc, preferred_name_blind,
          dob_enc, dob_blind, legal_status, admitted_at
        ) VALUES (
          ${smuggled.child}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.homeB}::uuid,
          'YP-SMUGGLE',
          ${opaque}, ${opaque}, ${opaque}, ${opaque}, ${opaque}, ${opaque},
          'looked_after',
          ${validFrom}::timestamptz
        )`,
      placement: Prisma.sql`INSERT INTO placement
        (id, tenant_id, child_id, authority_id, started_at)
        VALUES (
          ${smuggled.placement}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.childOther}::uuid,
          ${ids.authorityOther}::uuid,
          ${validFrom}::timestamptz
        )`,
      plan: Prisma.sql`INSERT INTO plan
        (id, tenant_id, child_id, type, version)
        VALUES (
          ${smuggled.plan}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.childOther}::uuid,
          'risk',
          1
        )`,
      relationship: Prisma.sql`INSERT INTO relationship
        (id, tenant_id, child_id, person_name_enc, person_name_blind, relationship)
        VALUES (
          ${smuggled.relationship}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.childOther}::uuid,
          ${opaque},
          ${opaque},
          'cousin'
        )`,
      care_record: Prisma.sql`INSERT INTO care_record (
          id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version
        ) VALUES (
          ${smuggled.care_record}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.childOther}::uuid,
          ${ids.homeB}::uuid,
          ${ids.userOther}::uuid,
          'daily_log',
          'draft',
          ${validFrom}::timestamptz,
          0
        )`,
      record_version: Prisma.sql`INSERT INTO record_version
        (id, tenant_id, record_id, version, body)
        VALUES (
          ${smuggled.record_version}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.careRecordOther}::uuid,
          2,
          '{"what_happened":"smuggled"}'::jsonb
        )`,
      record_standard: Prisma.sql`INSERT INTO record_standard
        (id, tenant_id, record_id, standard_code)
        VALUES (
          ${smuggled.record_standard}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.careRecordOther}::uuid,
          'QS2'
        )`,
      notification: Prisma.sql`INSERT INTO notification
        (id, tenant_id, record_id, recipient, method, sent_at, created_by)
        VALUES (
          ${smuggled.notification}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.careRecordOther}::uuid,
          'police',
          'phone',
          ${validFrom}::timestamptz,
          ${ids.userOther}::uuid
        )`,
      staff_task: Prisma.sql`INSERT INTO staff_task
        (id, tenant_id, home_id, owner_user_id, title, source, priority, status, created_by)
        VALUES (
          ${smuggled.staff_task}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.homeB}::uuid,
          ${ids.userOther}::uuid,
          'Smuggled task',
          'manual',
          'high',
          'open',
          ${ids.userOther}::uuid
        )`,
      staff_member: Prisma.sql`INSERT INTO staff_member
        (id, tenant_id, user_id, role, home_ids, start_date, created_by)
        VALUES (
          ${smuggled.staff_member}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.userSpareB}::uuid,
          'registered_manager',
          ARRAY[${ids.homeB}::uuid],
          '2024-01-01'::date,
          ${ids.userOther}::uuid
        )`,
      qualification: Prisma.sql`INSERT INTO qualification
        (id, tenant_id, staff_id, type, status, due_by, created_by)
        VALUES (
          ${smuggled.qualification}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.staffMemberOther}::uuid,
          'L5',
          'required',
          '2028-01-01'::date,
          ${ids.userOther}::uuid
        )`,
      supervision: Prisma.sql`INSERT INTO supervision
        (id, tenant_id, staff_id, supervisor_id, next_due, created_by)
        VALUES (
          ${smuggled.supervision}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.staffMemberOther}::uuid,
          ${ids.staffMemberOtherLead}::uuid,
          '2027-01-01'::date,
          ${ids.userOther}::uuid
        )`,
      staff_shift: Prisma.sql`INSERT INTO staff_shift
        (id, tenant_id, home_id, staff_id, starts_at, ends_at, source, created_by)
        VALUES (
          ${smuggled.staff_shift}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.homeB}::uuid,
          ${ids.staffMemberOther}::uuid,
          ${validFrom}::timestamptz,
          ${validFrom}::timestamptz + interval '8 hours',
          'manual',
          ${ids.userOther}::uuid
        )`,
      leave_request: Prisma.sql`INSERT INTO leave_request
        (id, tenant_id, staff_id, starts_on, ends_on, status, created_by)
        VALUES (
          ${smuggled.leave_request}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.staffMemberOther}::uuid,
          '2027-01-10'::date,
          '2027-01-12'::date,
          'draft',
          ${ids.userOther}::uuid
        )`,
      data_import: Prisma.sql`INSERT INTO data_import
        (id, tenant_id, type, status, file_name, report, staged_rows, created_by)
        VALUES (
          ${smuggled.data_import}::uuid,
          ${ids.tenantB}::uuid,
          'training',
          'validated',
          'smuggled.csv',
          '{"accepted":0,"rejected":1,"rows":[],"summary":"smuggled"}'::jsonb,
          '[]'::jsonb,
          ${ids.userOther}::uuid
        )`,
      course: Prisma.sql`INSERT INTO course
        (id, tenant_id, title, category, mandatory_for_roles, status, created_by)
        VALUES (
          ${smuggled.course}::uuid,
          ${ids.tenantB}::uuid,
          'Smuggled course',
          'induction',
          ARRAY['residential_support_worker']::text[],
          'active',
          ${ids.userOther}::uuid
        )`,
      course_package: Prisma.sql`INSERT INTO course_package
        (id, tenant_id, course_id, scorm_version, manifest, s3_prefix, created_by)
        VALUES (
          ${smuggled.course_package}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.courseOther}::uuid,
          '1.2',
          '{}'::jsonb,
          'tenants/b/courses/smuggled',
          ${ids.userOther}::uuid
        )`,
      course_assignment: Prisma.sql`INSERT INTO course_assignment
        (id, tenant_id, course_id, assignee_type, assignee_user_id, created_by)
        VALUES (
          ${smuggled.course_assignment}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.courseOther}::uuid,
          'user',
          ${ids.userOtherStaff}::uuid,
          ${ids.userOther}::uuid
        )`,
      course_attempt: Prisma.sql`INSERT INTO course_attempt
        (id, tenant_id, assignment_id, package_id, user_id, cmi_data, completion_status, success_status, created_by)
        VALUES (
          ${smuggled.course_attempt}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.courseAssignmentOther}::uuid,
          ${ids.coursePackageOther}::uuid,
          ${ids.userOtherStaff}::uuid,
          '{}'::jsonb,
          'not_attempted',
          'unknown',
          ${ids.userOtherStaff}::uuid
        )`,
      certificate: Prisma.sql`INSERT INTO certificate
        (id, tenant_id, attempt_id, issued_at, file_key, created_by)
        VALUES (
          ${smuggled.certificate}::uuid,
          ${ids.tenantB}::uuid,
          ${smuggled.course_attempt}::uuid,
          ${validFrom}::timestamptz,
          'tenants/b/certs/smuggled.pdf',
          ${ids.userOther}::uuid
        )`,
      learning_reminder: Prisma.sql`INSERT INTO learning_reminder
        (id, tenant_id, assignment_id, user_id, channel, kind)
        VALUES (
          ${smuggled.learning_reminder}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.courseAssignmentOther}::uuid,
          ${ids.userOtherStaff}::uuid,
          'in_app',
          'assigned'
        )`,
      qualification_timescale: Prisma.sql`INSERT INTO qualification_timescale
        (id, tenant_id, qualification_type, within_months, regulation_code, title, verified, created_by)
        VALUES (
          ${smuggled.qualification_timescale}::uuid,
          ${ids.tenantB}::uuid,
          'L5',
          36,
          'CHR-2015-28',
          'Level 5 Diploma for residential managers',
          false,
          ${ids.userOther}::uuid
        )`,
      framework: Prisma.sql`INSERT INTO framework
        (id, tenant_id, code, version, title, status, effective_from)
        VALUES (
          ${smuggled.framework}::uuid,
          ${ids.tenantB}::uuid,
          'SMUGGLE-FW',
          1,
          'Smuggled framework',
          'active',
          '2026-04-01'::date
        )`,
      regulation_ref: Prisma.sql`INSERT INTO regulation_ref
        (id, tenant_id, code, title, verified)
        VALUES (
          ${smuggled.regulation_ref}::uuid,
          ${ids.tenantB}::uuid,
          'SMUGGLE-REG',
          'Smuggled regulation',
          false
        )`,
      quality_standard: Prisma.sql`INSERT INTO quality_standard
        (id, tenant_id, framework_id, code, title, regulation_ref_id)
        VALUES (
          ${smuggled.quality_standard}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.frameworkB}::uuid,
          'QS2',
          'Smuggled standard',
          ${ids.regulationB}::uuid
        )`,
      evaluation_area: Prisma.sql`INSERT INTO evaluation_area
        (id, tenant_id, framework_id, code, title)
        VALUES (
          ${smuggled.evaluation_area}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.frameworkB}::uuid,
          'QS2',
          'Smuggled area'
        )`,
      criterion: Prisma.sql`INSERT INTO criterion
        (id, tenant_id, area_id, statement, grade_level)
        VALUES (
          ${smuggled.criterion}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.areaB}::uuid,
          'Smuggled criterion',
          'expected'
        )`,
      criterion_standard: Prisma.sql`INSERT INTO criterion_standard
        (id, tenant_id, criterion_id, quality_standard_id)
        VALUES (
          ${smuggled.criterion_standard}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.criterionB}::uuid,
          ${ids.qualityB}::uuid
        )`,
      evidence_rule: Prisma.sql`INSERT INTO evidence_rule
        (id, tenant_id, framework_id, criterion_id, rule_code, description, record_types, scope)
        VALUES (
          ${smuggled.evidence_rule}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.frameworkB}::uuid,
          ${ids.criterionB}::uuid,
          'SMUGGLE-RULE',
          'Smuggled rule',
          ARRAY['daily_log'],
          'child'
        )`,
      rule_pack_version: Prisma.sql`INSERT INTO rule_pack_version
        (id, tenant_id, pack_id, version, created_by)
        VALUES (
          ${smuggled.rule_pack_version}::uuid,
          ${ids.tenantB}::uuid,
          'smuggle-pack',
          '9.9.9',
          ${ids.userOther}::uuid
        )`,
      rule_run: Prisma.sql`INSERT INTO rule_run
        (id, tenant_id, pack_version_id, trigger, started_at, created_by)
        VALUES (
          ${smuggled.rule_run}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.rulePackOther}::uuid,
          'on_save',
          ${validFrom}::timestamptz,
          ${ids.userOther}::uuid
        )`,
      rule_result: Prisma.sql`INSERT INTO rule_result
        (id, tenant_id, run_id, rule_code, regulation_reference, scope_type, scope_id, home_id, status, explanation, created_by)
        VALUES (
          ${smuggled.rule_result}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.ruleRunOther}::uuid,
          'SMUGGLE-RULE',
          'CHR-2015-6',
          'home',
          ${ids.homeB}::uuid,
          ${ids.homeB}::uuid,
          'red',
          'Smuggled result',
          ${ids.userOther}::uuid
        )`,
      compliance_action: Prisma.sql`INSERT INTO compliance_action
        (id, tenant_id, home_id, source, owner_id, due_at, status, created_by)
        VALUES (
          ${smuggled.compliance_action}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.homeB}::uuid,
          'reg44',
          ${ids.userOther}::uuid,
          ${validFrom}::timestamptz,
          'open',
          ${ids.userOther}::uuid
        )`,
      compliance_threshold: Prisma.sql`INSERT INTO compliance_threshold
        (id, tenant_id, code, label, value_int, unit, created_by)
        VALUES (
          ${smuggled.compliance_threshold}::uuid,
          ${ids.tenantB}::uuid,
          'restraint_count',
          'Restraints before a notification',
          3,
          'count',
          ${ids.userOther}::uuid
        )`,
      reg44_visit: Prisma.sql`INSERT INTO reg44_visit
        (id, tenant_id, home_id, visited_on, visitor_name, visit_type, children_spoken_to, children_living_there, created_by)
        VALUES (
          ${smuggled.reg44_visit}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.homeB}::uuid,
          '2026-11-01'::date,
          'Smuggled Visitor',
          'announced',
          0,
          0,
          ${ids.userOther}::uuid
        )`,
      reg44_recommendation: Prisma.sql`INSERT INTO reg44_recommendation
        (id, tenant_id, visit_id, home_id, body, standard_code, owner_id, due_on, created_by)
        VALUES (
          ${smuggled.reg44_recommendation}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.reg44VisitOther}::uuid,
          ${ids.homeB}::uuid,
          'Smuggled recommendation',
          'QS1',
          ${ids.userOther}::uuid,
          '2026-12-01'::date,
          ${ids.userOther}::uuid
        )`,
      record_embedding: Prisma.sql`INSERT INTO record_embedding
        (id, tenant_id, record_id, home_id, child_id, model_id, embedding, created_by)
        VALUES (
          ${smuggled.record_embedding}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.careRecordOther}::uuid,
          ${ids.homeB}::uuid,
          ${ids.childOther}::uuid,
          'stub-smuggle',
          '[1,0,0,0,0,0,0,0]'::vector,
          ${ids.userOther}::uuid
        )`,
      ai_output: Prisma.sql`INSERT INTO ai_output
        (id, tenant_id, home_id, output_type, prompt_version, model_id, output_text, status, created_by)
        VALUES (
          ${smuggled.ai_output}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.homeB}::uuid,
          'note',
          'system-v1',
          'stub',
          'Smuggled draft',
          'draft',
          ${ids.userOther}::uuid
        )`,
      evidence_pack: Prisma.sql`INSERT INTO evidence_pack
        (id, tenant_id, child_id, period_start, period_end, status, created_by)
        VALUES (
          ${smuggled.evidence_pack}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.childOther}::uuid,
          '2026-06-01'::date,
          '2026-11-30'::date,
          'draft',
          ${ids.userOther}::uuid
        )`,
      api_client: Prisma.sql`INSERT INTO api_client
        (id, tenant_id, name, client_key, secret_hash, scopes, created_by)
        VALUES (
          ${smuggled.api_client}::uuid,
          ${ids.tenantB}::uuid,
          'Smuggled client',
          'ink_smuggled_fixture',
          'hash-smuggled',
          ARRAY['homes:read']::text[],
          ${ids.userOther}::uuid
        )`,
      api_access_token: Prisma.sql`INSERT INTO api_access_token
        (id, tenant_id, api_client_id, token_hash, expires_at)
        VALUES (
          ${smuggled.api_access_token}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.apiClientOther}::uuid,
          'token-hash-smuggled',
          now() + interval '15 minutes'
        )`,
      idempotency_key: Prisma.sql`INSERT INTO idempotency_key
        (id, tenant_id, api_client_id, idempotency_key, request_hash, status_code, response)
        VALUES (
          ${smuggled.idempotency_key}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.apiClientOther}::uuid,
          'smuggled-key-01',
          'hash',
          200,
          '{}'::jsonb
        )`,
      webhook_subscription: Prisma.sql`INSERT INTO webhook_subscription
        (id, tenant_id, url, events, secret, created_by)
        VALUES (
          ${smuggled.webhook_subscription}::uuid,
          ${ids.tenantB}::uuid,
          'https://smuggled.example.test/hook',
          ARRAY['record.signed']::text[],
          'smuggled-secret',
          ${ids.userOther}::uuid
        )`,
      email_message: Prisma.sql`INSERT INTO email_message
        (id, tenant_id, to_address, subject, body, created_by)
        VALUES (
          ${smuggled.email_message}::uuid,
          ${ids.tenantB}::uuid,
          'smuggled@example.test',
          'Training is due',
          'A course is due this month.',
          ${ids.userOther}::uuid
        )`,
      mcp_allow: Prisma.sql`INSERT INTO mcp_allow
        (id, tenant_id, client_key, created_by)
        VALUES (
          ${smuggled.mcp_allow}::uuid,
          ${ids.tenantB}::uuid,
          'ink_smuggled_mcp',
          ${ids.userOther}::uuid
        )`,
      outbox_event: Prisma.sql`INSERT INTO outbox_event
        (id, tenant_id, event_type, payload)
        VALUES (
          ${smuggled.outbox_event}::uuid,
          ${ids.tenantB}::uuid,
          'record.signed',
          '{"recordId":"00000000-0000-4000-8000-0000000001c2"}'::jsonb
        )`,
      api_rate_bucket: Prisma.sql`INSERT INTO api_rate_bucket
        (id, tenant_id, api_client_id, window_start, hits)
        VALUES (
          ${smuggled.api_rate_bucket}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.apiClientOther}::uuid,
          now(),
          1
        )`,
      commissioner_request: Prisma.sql`INSERT INTO commissioner_request
        (id, tenant_id, evidence_pack_id, authority_id, author_id, message, created_by)
        VALUES (
          ${smuggled.commissioner_request}::uuid,
          ${ids.tenantB}::uuid,
          ${ids.evidencePackOther}::uuid,
          ${ids.authorityOther}::uuid,
          ${ids.userOther}::uuid,
          'Smuggled request',
          ${ids.userOther}::uuid
        )`,
    };
    const discovered = await forcedTables(owner);
    expect(missingCoverage(discovered, Object.keys(writes))).toEqual([]);
    for (const [table, statement] of Object.entries(writes)) {
      await withRequestContext(wideContext, async (db) => {
        await expectDenied(table, () => db.$executeRaw(statement));
      });
    }
  });

  it("rejects a commissioner writing the other authority's agreement", async () => {
    await withRequestContext(northCommissioner, async (db) => {
      await expectDenied("data_sharing_agreement", () =>
        db.$executeRaw(Prisma.sql`INSERT INTO data_sharing_agreement (id, tenant_id, authority_id)
          VALUES (${smuggled.southAgreement}::uuid, ${ids.tenantA}::uuid, ${ids.authoritySouth}::uuid)`),
      );
    });
  });
});

async function expectVisible(context: RequestContext, session: "wide" | "north" | "south") {
  await withRequestContext(context, async (db) => {
    for (const [table, expected] of Object.entries(visible)) {
      const idColumn = table === "tenant_data_key" ? "tenant_id" : "id";
      const rows = await db.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT ${Prisma.raw(quoteIdentifier(idColumn))} AS id FROM ${Prisma.raw(quoteIdentifier(table))} ORDER BY 1`,
      );
      expect(rows.map((row) => row.id), table).toEqual([...expected[session]].sort());
    }
  });
}

async function expectDenied(table: string, run: () => Promise<unknown>) {
  let thrown: unknown;
  try {
    await run();
  } catch (error) {
    thrown = error;
  }
  expect(postgresCode(thrown), table).toBe("42501");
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

async function forcedTables(owner: Client): Promise<string[]> {
  const result = await owner.query<{ relname: string }>(`
    SELECT c.relname
    FROM pg_class AS c
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relrowsecurity
      AND c.relforcerowsecurity
    ORDER BY c.relname
  `);
  return result.rows.map((row) => row.relname);
}

async function deleteFixtures(owner: Client) {
  const tenants = [ids.tenantA, ids.tenantB, smuggled.tenant];
  await owner.query("DELETE FROM audit_event WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.audit,
  ]);
  await owner.query("DELETE FROM compliance_action WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.compliance_action,
  ]);
  await owner.query("DELETE FROM compliance_threshold WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.compliance_threshold,
  ]);
  await owner.query("DELETE FROM reg44_recommendation WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.reg44_recommendation,
  ]);
  await owner.query("DELETE FROM reg44_visit WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.reg44_visit,
  ]);
  await owner.query("DELETE FROM record_embedding WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.record_embedding,
  ]);
  await owner.query("DELETE FROM email_message WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.email_message,
  ]);
  await owner.query("DELETE FROM mcp_allow WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.mcp_allow,
  ]);
  await owner.query("DELETE FROM outbox_event WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.outbox_event,
  ]);
  await owner.query("DELETE FROM webhook_subscription WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.webhook_subscription,
  ]);
  await owner.query("DELETE FROM idempotency_key WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.idempotency_key,
  ]);
  await owner.query("DELETE FROM api_rate_bucket WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.api_rate_bucket,
  ]);
  await owner.query("DELETE FROM api_access_token WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.api_access_token,
  ]);
  await owner.query("DELETE FROM api_client WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.api_client,
  ]);
  await owner.query("DELETE FROM commissioner_request WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.commissioner_request,
  ]);
  await owner.query("DELETE FROM evidence_pack WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.evidence_pack,
  ]);
  await owner.query("DELETE FROM ai_output WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.ai_output,
  ]);
  await owner.query("DELETE FROM rule_result WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.rule_result,
  ]);
  await owner.query("DELETE FROM rule_run WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.rule_run,
  ]);
  await owner.query("DELETE FROM rule_pack_version WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.rule_pack_version,
  ]);
  await owner.query("DELETE FROM notification WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.notification,
  ]);
  await owner.query("DELETE FROM staff_task WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.staff_task,
  ]);
  await owner.query("DELETE FROM learning_reminder WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.learning_reminder,
  ]);
  await owner.query("DELETE FROM qualification_timescale WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.qualification_timescale,
  ]);
  await owner.query("DELETE FROM certificate WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.certificate,
  ]);
  await owner.query("DELETE FROM course_attempt WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.course_attempt,
  ]);
  await owner.query("DELETE FROM course_assignment WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.course_assignment,
  ]);
  await owner.query("DELETE FROM course_package WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.course_package,
  ]);
  await owner.query("DELETE FROM course WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.course,
  ]);
  await owner.query("DELETE FROM data_import WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.data_import,
  ]);
  await owner.query("DELETE FROM leave_request WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.leave_request,
  ]);
  await owner.query("DELETE FROM staff_shift WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.staff_shift,
  ]);
  await owner.query("DELETE FROM supervision WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.supervision,
  ]);
  await owner.query("DELETE FROM qualification WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.qualification,
  ]);
  await owner.query("DELETE FROM staff_member WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.staff_member,
  ]);
  await owner.query("DELETE FROM record_standard WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.record_standard,
  ]);
  await owner.query("DELETE FROM record_version WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.record_version,
  ]);
  await owner.query("DELETE FROM care_record WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.care_record,
  ]);
  await owner.query("DELETE FROM evidence_rule WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.evidence_rule,
  ]);
  await owner.query("DELETE FROM criterion_standard WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.criterion_standard,
  ]);
  await owner.query("DELETE FROM criterion WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.criterion,
  ]);
  await owner.query("DELETE FROM evaluation_area WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.evaluation_area,
  ]);
  await owner.query("DELETE FROM quality_standard WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.quality_standard,
  ]);
  await owner.query("DELETE FROM regulation_ref WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.regulation_ref,
  ]);
  await owner.query("DELETE FROM framework WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.framework,
  ]);
  await owner.query("DELETE FROM relationship WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.relationship,
  ]);
  await owner.query("DELETE FROM plan WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [tenants, smuggled.plan]);
  await owner.query("DELETE FROM placement WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.placement,
  ]);
  await owner.query("DELETE FROM child WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [tenants, smuggled.child]);
  await owner.query("DELETE FROM tenant_data_key WHERE tenant_id = ANY($1::uuid[])", [tenants]);
  await owner.query("DELETE FROM data_sharing_agreement WHERE tenant_id = ANY($1::uuid[]) OR id = ANY($2::uuid[])", [
    tenants,
    [smuggled.data_sharing_agreement, smuggled.southAgreement],
  ]);
  await owner.query("DELETE FROM role_assignment WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [
    tenants,
    smuggled.role_assignment,
  ]);
  await owner.query("DELETE FROM home WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [tenants, smuggled.home]);
  await owner.query("DELETE FROM authority WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [tenants, smuggled.authority]);
  await owner.query("DELETE FROM app_user WHERE tenant_id = ANY($1::uuid[]) OR id = $2", [tenants, smuggled.app_user]);
  await owner.query("DELETE FROM tenant WHERE id = ANY($1::uuid[])", [tenants]);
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
