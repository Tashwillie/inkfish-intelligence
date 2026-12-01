import { createHmac, timingSafeEqual } from "node:crypto";
import { isMvpRole, type MvpRole } from "./roles";

export type SessionPayload = {
  userId: string;
  tenantId: string;
  role: MvpRole;
  homeIds: readonly string[];
  authorityId: string | null;
  name: string;
  email: string;
  mfa: true;
  exp: number;
};

const localSecret = "inkfish-local-session-key-not-for-production";

export function sessionSecret(): string {
  const configured = process.env.WORKOS_COOKIE_PASSWORD;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Session signing is not configured.");
  }
  return localSecret;
}

export function sealSession(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = createHmac("sha256", sessionSecret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function openSession(value: string | undefined): SessionPayload | null {
  if (!value) return null;
  const [body, mac] = value.split(".");
  if (!body || !mac) return null;
  const expected = createHmac("sha256", sessionSecret()).update(body).digest("base64url");
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!isSession(parsed) || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function isSession(value: unknown): value is SessionPayload {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.userId === "string" &&
    typeof record.tenantId === "string" &&
    typeof record.role === "string" &&
    isMvpRole(record.role) &&
    Array.isArray(record.homeIds) &&
    record.homeIds.every((homeId) => typeof homeId === "string") &&
    (record.authorityId === null || typeof record.authorityId === "string") &&
    typeof record.name === "string" &&
    typeof record.email === "string" &&
    record.mfa === true &&
    typeof record.exp === "number"
  );
}
