import { DRAFT_TTL_MS } from "./types";

export function isDraftExpired(updatedAt: string, now = Date.now()): boolean {
  const updated = Date.parse(updatedAt);
  if (Number.isNaN(updated)) return true;
  return now - updated > DRAFT_TTL_MS;
}

export function draftExpiresAt(updatedAt: string): string {
  const updated = Date.parse(updatedAt);
  if (Number.isNaN(updated)) return updatedAt;
  return new Date(updated + DRAFT_TTL_MS).toISOString();
}
