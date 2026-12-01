// T-090. FR-INT-1. DECISION-19.
// Client credentials live in this database. WorkOS is not called: its region is not confirmed.

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

const managers = new Set(["responsible_individual", "tenant_admin"]);
const allowedScopes = new Set(["homes:read", "evidence:read", "records:read", "staff:read", "compliance:read", "webhooks:manage"]);
const RATE_LIMIT = 60;

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export type IssuedToken = {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  scope: string;
};

export type ApiCaller = {
  clientId: string;
  tenantId: string;
  scopes: string[];
  context: RequestContext;
};

export function hashApiSecret(value: string): string {
  const pepper = process.env.API_HASH_PEPPER ?? "local-dev-pepper";
  return createHash("sha256").update(`${pepper}:${value}`).digest("hex");
}

export function encodeCursor(offset: number): string {
  return Buffer.from(String(offset), "utf8").toString("base64url");
}

export function decodeCursor(cursor: string | null): number {
  if (!cursor) return 0;
  const text = Buffer.from(cursor, "base64url").toString("utf8");
  if (!/^\d+$/.test(text)) throw new ApiClientError("The cursor is not valid.", 400);
  return Number(text);
}

export function pageItems<T>(items: readonly T[], cursor: string | null, limit: number): { data: T[]; nextCursor: string | null } {
  const size = Math.min(Math.max(limit, 1), 200);
  const offset = decodeCursor(cursor);
  const data = items.slice(offset, offset + size);
  const next = offset + size < items.length ? encodeCursor(offset + size) : null;
  return { data, nextCursor: next };
}

export async function listApiClients(
  db: RequestDb,
  context: RequestContext,
): Promise<Array<{ id: string; name: string; clientKey: string; scopes: string[]; revoked: boolean }>> {
  if (!managers.has(context.role)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<Array<{ id: string; name: string; client_key: string; scopes: string[]; revoked_at: Date | null }>>`
    SELECT id::text, name, client_key, scopes, revoked_at FROM api_client ORDER BY created_at DESC
  `;
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    clientKey: row.client_key,
    scopes: row.scopes,
    revoked: row.revoked_at !== null,
  }));
}

export async function createApiClient(
  db: RequestDb,
  context: RequestContext,
  input: { name: string; scopes: readonly string[] },
): Promise<{ id: string; clientKey: string; secret: string; scopes: string[] }> {
  if (!managers.has(context.role)) throw new AccessDeniedError();
  const name = input.name.trim();
  if (name.length < 1 || name.length > 80) throw new ApiClientError("Name the client.", 400);
  const scopes = [...new Set(input.scopes)];
  if (scopes.length === 0 || scopes.some((scope) => !allowedScopes.has(scope))) {
    throw new ApiClientError("Choose a known scope.", 400);
  }
  const id = randomUUID();
  const clientKey = `ink_${randomBytes(12).toString("hex")}`;
  const secret = randomBytes(24).toString("hex");
  await db.$executeRaw`
    INSERT INTO api_client (id, tenant_id, name, client_key, secret_hash, scopes, created_by)
    VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${name},
      ${clientKey},
      ${hashApiSecret(secret)},
      ${scopes}::text[],
      ${context.userId}::uuid
    )
  `;
  return { id, clientKey, secret, scopes };
}

export async function matchApiClient(
  db: RequestDb,
  input: { clientKey: string; secret: string },
): Promise<ApiCaller> {
  const matched = await db.$queryRaw<Array<{ client_id: string; tenant_id: string; scopes: string[] }>>`
    SELECT client_id::text, tenant_id::text, scopes
    FROM inkfish_match_api_client(${input.clientKey}, ${hashApiSecret(input.secret)})
  `;
  const row = matched[0];
  if (!row) throw new ApiClientError("The client credentials were not accepted.", 401);
  return callerFrom(row.client_id, row.tenant_id, row.scopes);
}

export async function saveAccessToken(db: RequestDb, caller: ApiCaller): Promise<IssuedToken> {
  const accessToken = randomBytes(32).toString("hex");
  await db.$executeRaw`
    INSERT INTO api_access_token (id, tenant_id, api_client_id, token_hash, expires_at)
    VALUES (
      ${randomUUID()}::uuid,
      ${caller.tenantId}::uuid,
      ${caller.clientId}::uuid,
      ${hashApiSecret(accessToken)},
      now() + interval '15 minutes'
    )
  `;
  return { accessToken, tokenType: "Bearer", expiresIn: 900, scope: caller.scopes.join(" ") };
}

export async function authenticateBearer(db: RequestDb, bearer: string): Promise<ApiCaller> {
  const token = bearer.replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new ApiClientError("Send a bearer token.", 401);
  const matched = await db.$queryRaw<Array<{ client_id: string; tenant_id: string; scopes: string[] }>>`
    SELECT client_id::text, tenant_id::text, scopes
    FROM inkfish_match_api_token(${hashApiSecret(token)})
  `;
  const row = matched[0];
  if (!row) throw new ApiClientError("The access token was not accepted.", 401);
  return callerFrom(row.client_id, row.tenant_id, row.scopes);
}

export async function consumeRate(db: RequestDb, caller: ApiCaller): Promise<void> {
  const windowStart = new Date();
  windowStart.setUTCSeconds(0, 0);
  const rows = await db.$queryRaw<Array<{ hits: number }>>`
    INSERT INTO api_rate_bucket (id, tenant_id, api_client_id, window_start, hits)
    VALUES (${randomUUID()}::uuid, ${caller.tenantId}::uuid, ${caller.clientId}::uuid, ${windowStart.toISOString()}::timestamptz, 1)
    ON CONFLICT (api_client_id, window_start)
    DO UPDATE SET hits = api_rate_bucket.hits + 1
    RETURNING hits
  `;
  const hits = rows[0]?.hits ?? 1;
  if (hits > RATE_LIMIT) throw new ApiClientError("Too many requests.", 429);
}

export async function listHomesV1(
  db: RequestDb,
  caller: ApiCaller,
  cursor: string | null,
  limit: number,
): Promise<{ data: Array<{ id: string; name: string }>; nextCursor: string | null }> {
  if (!caller.scopes.includes("homes:read")) throw new ApiClientError("The homes:read scope is required.", 403);
  const rows = await db.$queryRaw<Array<{ id: string; name: string }>>`
    SELECT id::text, name FROM home ORDER BY name, id
  `;
  return pageItems(rows, cursor, limit);
}

export async function withIdempotency<T>(
  db: RequestDb,
  caller: ApiCaller,
  key: string,
  requestHash: string,
  run: () => Promise<{ status: number; body: T }>,
): Promise<{ status: number; body: T; replayed: boolean }> {
  if (key.length < 8 || key.length > 200) throw new ApiClientError("The idempotency key is not valid.", 400);
  const existing = await db.$queryRaw<Array<{ request_hash: string; status_code: number; response: T }>>`
    SELECT request_hash, status_code, response
    FROM idempotency_key
    WHERE api_client_id = ${caller.clientId}::uuid
      AND idempotency_key = ${key}
    LIMIT 1
  `;
  const prior = existing[0];
  if (prior) {
    if (prior.request_hash !== requestHash) throw new ApiClientError("This idempotency key was used for a different request.", 409);
    return { status: prior.status_code, body: prior.response, replayed: true };
  }
  const result = await run();
  await db.$executeRaw`
    INSERT INTO idempotency_key (id, tenant_id, api_client_id, idempotency_key, request_hash, status_code, response)
    VALUES (
      ${randomUUID()}::uuid,
      ${caller.tenantId}::uuid,
      ${caller.clientId}::uuid,
      ${key},
      ${requestHash},
      ${result.status},
      ${JSON.stringify(result.body)}::jsonb
    )
  `;
  return { ...result, replayed: false };
}

function callerFrom(clientId: string, tenantId: string, scopes: string[]): ApiCaller {
  return {
    clientId,
    tenantId,
    scopes,
    context: {
      tenantId,
      userId: clientId,
      role: "responsible_individual",
      homeIds: [],
      authorityId: null,
    },
  };
}
