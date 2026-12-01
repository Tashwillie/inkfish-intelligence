// T-026. DECISION-8. Server-side material for the device draft key.

import { createHmac } from "node:crypto";
import { sessionSecret } from "../session";

/** Deterministic key material for one signed-in person. Never log this value. */
export function offlineDraftKeyMaterial(tenantId: string, userId: string): string {
  return createHmac("sha256", sessionSecret())
    .update(`offline-draft:v1:${tenantId}:${userId}`)
    .digest("base64url");
}
