// T-020. FR-CHD-3. DECISION-7. Per-tenant data and blind keys, wrapped at rest.

import type { RequestDb } from "../tenancy/public";
import { newTenantKeyMaterial, openTenantKeys, type TenantFieldKeys } from "./field-crypto";

type KeyRow = {
  wrapped_data_key: Buffer;
  wrapped_blind_key: Buffer;
  key_version: number;
};

/** Returns existing keys or creates them inside the caller's request transaction. */
export async function ensureTenantFieldKeys(db: RequestDb, tenantId: string): Promise<TenantFieldKeys> {
  const existing = await db.$queryRaw<KeyRow[]>`
    SELECT wrapped_data_key, wrapped_blind_key, key_version
    FROM tenant_data_key
    WHERE tenant_id = ${tenantId}::uuid
  `;
  const row = existing[0];
  if (row) {
    return openTenantKeys({
      wrappedDataKey: row.wrapped_data_key,
      wrappedBlindKey: row.wrapped_blind_key,
      keyVersion: row.key_version,
    });
  }

  const material = newTenantKeyMaterial();
  await db.$executeRaw`
    INSERT INTO tenant_data_key (tenant_id, key_version, wrapped_data_key, wrapped_blind_key)
    VALUES (
      ${tenantId}::uuid,
      ${material.keyVersion},
      ${material.wrappedDataKey},
      ${material.wrappedBlindKey}
    )
    ON CONFLICT (tenant_id) DO NOTHING
  `;

  const stored = await db.$queryRaw<KeyRow[]>`
    SELECT wrapped_data_key, wrapped_blind_key, key_version
    FROM tenant_data_key
    WHERE tenant_id = ${tenantId}::uuid
  `;
  const created = stored[0];
  if (!created) {
    throw new Error("Tenant field keys could not be created.");
  }
  return openTenantKeys({
    wrappedDataKey: created.wrapped_data_key,
    wrappedBlindKey: created.wrapped_blind_key,
    keyVersion: created.key_version,
  });
}
