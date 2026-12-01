// T-100. FR-CMP-5.
// The switch turns drafts on or off. It does not enable Bedrock.

import type { RequestContext, RequestDb } from "./request-context";
import { AccessDeniedError } from "./access";

const editors = new Set(["responsible_individual", "tenant_admin", "registered_manager"]);

export function readAiEnabled(settings: unknown): boolean {
  if (!settings || typeof settings !== "object" || !("aiEnabled" in settings)) return true;
  return (settings as { aiEnabled: unknown }).aiEnabled !== false;
}

export async function getAiEnabled(db: RequestDb, context: RequestContext): Promise<boolean> {
  if (!editors.has(context.role)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<Array<{ settings: unknown }>>`
    SELECT settings FROM tenant WHERE id = ${context.tenantId}::uuid LIMIT 1
  `;
  return readAiEnabled(rows[0]?.settings);
}

export async function setAiEnabled(db: RequestDb, context: RequestContext, enabled: boolean): Promise<boolean> {
  if (context.role !== "responsible_individual" && context.role !== "tenant_admin") throw new AccessDeniedError();
  await db.$executeRaw`
    UPDATE tenant
    SET settings = COALESCE(settings, '{}'::jsonb) || jsonb_build_object('aiEnabled', ${enabled}::boolean)
    WHERE id = ${context.tenantId}::uuid
  `;
  return enabled;
}
