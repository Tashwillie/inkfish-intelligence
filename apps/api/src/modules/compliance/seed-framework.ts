// T-022. FR-CMP-6. Seeds the active framework pack for one tenant. Safe to re-run.

import { createHash, randomUUID } from "node:crypto";
import type { Client } from "pg";
import {
  extraRegulationPack,
  FRAMEWORK_CODE,
  FRAMEWORK_VERSION,
  qualityStandardPack,
} from "./framework-pack";

const effectiveFrom = "2026-04-01";

/** Writes QS1–QS9, regulation refs, criteria and example evidence rules for a tenant. */
export async function seedFrameworkPack(owner: Client, tenantId: string): Promise<void> {
  const frameworkId = stableId(tenantId, `framework:${FRAMEWORK_CODE}:${FRAMEWORK_VERSION}`);
  await owner.query(
    `
      INSERT INTO framework (id, tenant_id, code, version, title, status, effective_from)
      VALUES ($1, $2, $3, $4, $5, 'active', $6::date)
      ON CONFLICT (tenant_id, code, version) DO UPDATE
        SET title = EXCLUDED.title,
            status = EXCLUDED.status,
            effective_from = EXCLUDED.effective_from,
            updated_at = now()
    `,
    [
      frameworkId,
      tenantId,
      FRAMEWORK_CODE,
      FRAMEWORK_VERSION,
      "SCCIF children's homes — April 2026",
      effectiveFrom,
    ],
  );
  const framework = await owner.query<{ id: string }>(
    `SELECT id FROM framework WHERE tenant_id = $1 AND code = $2 AND version = $3`,
    [tenantId, FRAMEWORK_CODE, FRAMEWORK_VERSION],
  );
  const activeFrameworkId = framework.rows[0]?.id;
  if (!activeFrameworkId) throw new Error("Framework pack could not be created.");

  for (const regulation of [
    ...qualityStandardPack.map((item) => ({
      code: item.regulationCode,
      title: item.regulationTitle,
      summary: item.title,
      verified: true,
    })),
    ...extraRegulationPack,
  ]) {
    await owner.query(
      `
        INSERT INTO regulation_ref (id, tenant_id, code, title, summary, verified)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (tenant_id, code) DO UPDATE
          SET title = EXCLUDED.title,
              summary = EXCLUDED.summary,
              verified = EXCLUDED.verified,
              updated_at = now()
      `,
      [
        stableId(tenantId, `regulation:${regulation.code}`),
        tenantId,
        regulation.code,
        regulation.title,
        regulation.summary,
        regulation.verified,
      ],
    );
  }

  for (const standard of qualityStandardPack) {
    const regulation = await owner.query<{ id: string }>(
      `SELECT id FROM regulation_ref WHERE tenant_id = $1 AND code = $2`,
      [tenantId, standard.regulationCode],
    );
    const regulationId = regulation.rows[0]?.id;
    if (!regulationId) throw new Error(`Missing regulation ${standard.regulationCode}.`);

    const standardId = stableId(tenantId, `standard:${FRAMEWORK_CODE}:${standard.code}`);
    await owner.query(
      `
        INSERT INTO quality_standard (id, tenant_id, framework_id, code, title, regulation_ref_id)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (tenant_id, framework_id, code) DO UPDATE
          SET title = EXCLUDED.title,
              regulation_ref_id = EXCLUDED.regulation_ref_id,
              updated_at = now()
      `,
      [standardId, tenantId, activeFrameworkId, standard.code, standard.title, regulationId],
    );

    const areaId = stableId(tenantId, `area:${FRAMEWORK_CODE}:${standard.code}`);
    await owner.query(
      `
        INSERT INTO evaluation_area (id, tenant_id, framework_id, code, title)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (tenant_id, framework_id, code) DO UPDATE
          SET title = EXCLUDED.title,
              updated_at = now()
      `,
      [areaId, tenantId, activeFrameworkId, standard.code, standard.title],
    );

    const criterionId = stableId(tenantId, `criterion:${FRAMEWORK_CODE}:${standard.code}`);
    const existingCriterion = await owner.query<{ id: string }>(
      `SELECT id FROM criterion WHERE tenant_id = $1 AND area_id = $2 AND statement = $3`,
      [tenantId, areaId, standard.exampleRule],
    );
    let resolvedCriterionId = existingCriterion.rows[0]?.id;
    if (!resolvedCriterionId) {
      resolvedCriterionId = criterionId;
      await owner.query(
        `
          INSERT INTO criterion (id, tenant_id, area_id, statement, grade_level)
          VALUES ($1, $2, $3, $4, 'expected')
          ON CONFLICT (id) DO UPDATE
            SET statement = EXCLUDED.statement,
                grade_level = EXCLUDED.grade_level,
                updated_at = now()
        `,
        [criterionId, tenantId, areaId, standard.exampleRule],
      );
    }

    const storedStandard = await owner.query<{ id: string }>(
      `SELECT id FROM quality_standard WHERE tenant_id = $1 AND framework_id = $2 AND code = $3`,
      [tenantId, activeFrameworkId, standard.code],
    );
    const resolvedStandardId = storedStandard.rows[0]?.id;
    if (!resolvedStandardId) throw new Error(`Missing quality standard ${standard.code}.`);

    await owner.query(
      `
        INSERT INTO criterion_standard (id, tenant_id, criterion_id, quality_standard_id)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (tenant_id, criterion_id, quality_standard_id) DO NOTHING
      `,
      [
        stableId(tenantId, `criterion-standard:${FRAMEWORK_CODE}:${standard.code}`),
        tenantId,
        resolvedCriterionId,
        resolvedStandardId,
      ],
    );

    const ruleCode = `${standard.code}-MVP-1`;
    await owner.query(
      `
        INSERT INTO evidence_rule (
          id, tenant_id, framework_id, criterion_id, rule_code, description,
          regulation_ref_id, record_types, conditions, thresholds, scope
        )
        VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8::text[], '{}'::jsonb, '{}'::jsonb, $9
        )
        ON CONFLICT (tenant_id, framework_id, rule_code) DO UPDATE
          SET description = EXCLUDED.description,
              regulation_ref_id = EXCLUDED.regulation_ref_id,
              record_types = EXCLUDED.record_types,
              scope = EXCLUDED.scope,
              updated_at = now()
      `,
      [
        stableId(tenantId, `rule:${FRAMEWORK_CODE}:${ruleCode}`),
        tenantId,
        activeFrameworkId,
        resolvedCriterionId,
        ruleCode,
        standard.exampleRule,
        regulationId,
        [...standard.recordTypes],
        standard.scope,
      ],
    );
  }
}

/** Deterministic UUID so re-seeds update the same rows for a tenant. */
export function stableId(tenantId: string, label: string): string {
  const digest = createHash("sha256").update(`${tenantId}:${label}`).digest();
  const bytes = Buffer.from(digest.subarray(0, 16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function newFrameworkFixtureId(): string {
  return randomUUID();
}
