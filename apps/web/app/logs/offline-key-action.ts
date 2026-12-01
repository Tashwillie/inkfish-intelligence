"use server";

import { cookies } from "next/headers";
import { offlineDraftKeyMaterial } from "../../lib/offline/draft-key";
import { openSession, sessionCookieName } from "../../lib/session";

export async function getOfflineDraftKey(): Promise<{
  keyMaterial: string;
  userId: string;
  tenantId: string;
} | null> {
  const store = await cookies();
  const session = openSession(store.get(sessionCookieName)?.value);
  if (!session) return null;
  return {
    keyMaterial: offlineDraftKeyMaterial(session.tenantId, session.userId),
    userId: session.userId,
    tenantId: session.tenantId,
  };
}
