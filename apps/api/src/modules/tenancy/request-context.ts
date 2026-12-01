// DECISION-1. Every request query runs in one transaction on the application role.
// The transaction sets app.tenant_id, app.user_id, app.role, app.home_ids and
// app.authority_id. The migration role is never used here.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@prisma/client";
import { isStaffRole, type StaffRole } from "./roles";

const applicationRole = "inkfish_app";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RequestContext = {
  tenantId: string;
  userId: string;
  role: StaffRole;
  homeIds: readonly string[];
  authorityId: string | null;
};

export type RequestDb = Prisma.TransactionClient;

let client: PrismaClient | undefined;
let clientUrl: string | undefined;
let roleConfirmed = false;

export async function withRequestContext<T>(
  context: RequestContext,
  run: (db: RequestDb) => Promise<T>,
): Promise<T> {
  const session = normaliseContext(context);
  const url = applicationDatabaseUrl();
  const db = clientFor(url);
  await assertApplicationRole(db);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT
        set_config('app.tenant_id', ${session.tenantId}, true),
        set_config('app.user_id', ${session.userId}, true),
        set_config('app.role', ${session.role}, true),
        set_config('app.home_ids', ${session.homeIds.join(",")}, true),
        set_config('app.authority_id', ${session.authorityId ?? ""}, true)
    `;
    return run(tx);
  });
}

export async function closeRequestContext(): Promise<void> {
  const current = client;
  client = undefined;
  clientUrl = undefined;
  roleConfirmed = false;
  if (current) await current.$disconnect();
}

function normaliseContext(context: RequestContext): RequestContext {
  const tenantId = requiredUuid("tenantId", context.tenantId);
  const userId = requiredUuid("userId", context.userId);
  if (!isStaffRole(context.role)) {
    throw new Error("Request context role is not a staff role.");
  }
  const homeIds = context.homeIds.map((homeId, index) => requiredUuid(`homeIds[${index}]`, homeId));
  const authorityId =
    context.authorityId === null ? null : requiredUuid("authorityId", context.authorityId);
  return { tenantId, userId, role: context.role, homeIds, authorityId };
}

function requiredUuid(field: string, value: string): string {
  if (!uuidPattern.test(value)) {
    throw new Error(`Request context ${field} is not a uuid.`);
  }
  return value.toLowerCase();
}

function applicationDatabaseUrl(): string {
  const url = configuredUrl("DATABASE_URL");
  assertApplicationRoleUrl(url);
  return url;
}

export function assertApplicationRoleUrl(connectionString: string): void {
  let username: string;
  try {
    username = decodeURIComponent(new URL(connectionString).username);
  } catch {
    throw new Error("DATABASE_URL is not a valid connection string.");
  }
  if (username !== applicationRole) {
    throw new Error("Request queries must use the application role.");
  }
}

function configuredUrl(name: string): string {
  const fromEnv = process.env[name];
  if (fromEnv) return fromEnv;
  let directory = process.cwd();
  for (let depth = 0; depth < 4; depth += 1) {
    if (existsSync(path.join(directory, ".env.example"))) {
      for (const file of [".env", ".env.example"]) {
        const fullPath = path.join(directory, file);
        if (!existsSync(fullPath)) continue;
        const line = readFileSync(fullPath, "utf8")
          .split(/\r?\n/)
          .find((entry) => entry.startsWith(`${name}=`));
        if (line) return line.slice(name.length + 1).trim();
      }
    }
    directory = path.dirname(directory);
  }
  throw new Error(`${name} is not set. Start the local database with compose.yaml.`);
}

function clientFor(url: string): PrismaClient {
  if (client && clientUrl !== url) {
    throw new Error("The application database URL changed while the client was open.");
  }
  if (!client) {
    client = new PrismaClient({
      adapter: new PrismaPg(url),
      log: [],
    });
    clientUrl = url;
    roleConfirmed = false;
  }
  return client;
}

async function assertApplicationRole(db: PrismaClient): Promise<void> {
  if (roleConfirmed) return;
  const rows = await db.$queryRaw<
    Array<{ current_user: string; rolsuper: boolean; rolbypassrls: boolean }>
  >`
    SELECT current_user, rolsuper, rolbypassrls
    FROM pg_roles
    WHERE rolname = current_user
  `;
  const row = rows[0];
  if (!row || row.current_user !== applicationRole || row.rolsuper || row.rolbypassrls) {
    throw new Error("Request queries must use the non-superuser application role.");
  }
  roleConfirmed = true;
}
