// T-062. FR-CMP-2. One repeatable BullMQ sweep enqueues a job per tenant.
// The worker runs only when COMPLIANCE_WORKER=true and REDIS_URL is set.

import { Queue, Worker, type ConnectionOptions } from "bullmq";
import { Client } from "pg";
import { closeRequestContext, withRequestContext, type RequestContext } from "../tenancy/public";
import { runNightlyCompliance } from "./runner";

export const COMPLIANCE_QUEUE = "compliance-nightly";

export const nightlyRepeat = {
  pattern: "0 2 * * *",
  tz: "Europe/London",
};

export interface TenantRunner {
  tenantId: string;
  userId: string;
}

export function complianceJobId(tenantId: string, day: string): string {
  return `compliance-${tenantId}-${day}`;
}

export async function listTenantRunners(owner: {
  query: (sql: string) => Promise<{ rows: TenantRunner[] }>;
}): Promise<TenantRunner[]> {
  const result = await owner.query(`
    SELECT DISTINCT ON (t.id) t.id AS "tenantId", u.id AS "userId"
    FROM tenant AS t
    JOIN app_user AS u ON u.tenant_id = t.id
    JOIN role_assignment AS r ON r.user_id = u.id AND r.tenant_id = t.id
    WHERE r.role = 'responsible_individual'
      AND (r.valid_to IS NULL OR r.valid_to > now())
    ORDER BY t.id, u.id
  `);
  return result.rows;
}

export function createComplianceQueue(redisUrl: string): Queue {
  return new Queue(COMPLIANCE_QUEUE, { connection: redisConnection(redisUrl) });
}

export async function registerNightlySweep(queue: Queue): Promise<void> {
  await queue.add("sweep", {}, { repeat: nightlyRepeat, jobId: "compliance-sweep" });
}

export function startComplianceWorker(redisUrl: string, migrationUrl: string): Worker {
  return new Worker(
    COMPLIANCE_QUEUE,
    async (job) => {
      if (job.name === "sweep") {
        const owner = new Client({ connectionString: migrationUrl });
        await owner.connect();
        try {
          const runners = await listTenantRunners(owner);
          const queue = createComplianceQueue(redisUrl);
          const day = new Date().toISOString().slice(0, 10);
          for (const runner of runners) {
            await queue.add("tenant", runner, { jobId: complianceJobId(runner.tenantId, day) });
          }
          await queue.close();
        } finally {
          await owner.end();
        }
        return;
      }
      const data = job.data as TenantRunner;
      const context: RequestContext = {
        tenantId: data.tenantId,
        userId: data.userId,
        role: "responsible_individual",
        homeIds: [],
        authorityId: null,
      };
      try {
        await withRequestContext(context, (db) => runNightlyCompliance(db, context));
      } finally {
        await closeRequestContext();
      }
    },
    { connection: redisConnection(redisUrl) },
  );
}

function redisConnection(redisUrl: string): ConnectionOptions {
  const parsed = new URL(redisUrl);
  const port = parsed.port ? Number(parsed.port) : 6379;
  return {
    host: parsed.hostname,
    port,
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
  };
}
