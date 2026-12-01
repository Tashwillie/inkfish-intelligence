// T-091. FR-INT-2.
// Payloads are ids. Delivery is at-least-once and signed.

import { createHmac, randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

export const OUTBOX_EVENTS = [
  "record.signed",
  "incident.created",
  "rule.status_changed",
  "evidence_pack.approved",
  "staff.training_expiring",
] as const;

export type OutboxEventType = (typeof OUTBOX_EVENTS)[number];

const managers = new Set(["responsible_individual", "tenant_admin"]);

export function signWebhook(secret: string, timestamp: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

export function nextAttemptAt(attempts: number, now: Date): Date {
  const minutes = Math.min(2 ** Math.max(attempts, 0), 24 * 60);
  return new Date(now.getTime() + minutes * 60 * 1000);
}

export async function listWebhookSubscriptions(
  db: RequestDb,
  context: RequestContext,
): Promise<Array<{ id: string; url: string; events: string[]; active: boolean }>> {
  if (!managers.has(context.role)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<Array<{ id: string; url: string; events: string[]; active: boolean }>>`
    SELECT id::text, url, events, active FROM webhook_subscription ORDER BY created_at DESC
  `;
  return rows;
}

export async function createWebhookSubscription(
  db: RequestDb,
  context: RequestContext,
  input: { url: string; events: readonly string[]; secret: string },
): Promise<{ id: string }> {
  if (!managers.has(context.role)) throw new AccessDeniedError();
  if (!input.url.startsWith("https://") || input.url.length > 300) throw new AccessDeniedError();
  const events = input.events.filter((event): event is OutboxEventType => OUTBOX_EVENTS.includes(event as OutboxEventType));
  if (events.length === 0 || input.secret.length < 16) throw new AccessDeniedError();
  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO webhook_subscription (id, tenant_id, url, events, secret, created_by)
    VALUES (${id}::uuid, ${context.tenantId}::uuid, ${input.url}, ${events}::text[], ${input.secret}, ${context.userId}::uuid)
  `;
  return { id };
}

export async function enqueueOutbox(
  db: RequestDb,
  context: RequestContext,
  eventType: OutboxEventType,
  payload: Record<string, string>,
): Promise<{ id: string }> {
  if (!managers.has(context.role) && context.role !== "registered_manager") throw new AccessDeniedError();
  if (!OUTBOX_EVENTS.includes(eventType)) throw new AccessDeniedError();
  for (const value of Object.values(payload)) {
    if (value.length > 80) throw new AccessDeniedError();
  }
  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO outbox_event (id, tenant_id, event_type, payload)
    VALUES (${id}::uuid, ${context.tenantId}::uuid, ${eventType}, ${JSON.stringify(payload)}::jsonb)
  `;
  return { id };
}

export async function dispatchDueEvents(
  db: RequestDb,
  deliver: (input: { url: string; body: string; headers: Record<string, string> }) => Promise<boolean>,
  now = new Date(),
): Promise<{ delivered: number; failed: number }> {
  const events = await db.$queryRaw<
    Array<{ id: string; tenant_id: string; event_type: string; payload: Record<string, string>; attempts: number }>
  >`
    SELECT id::text, tenant_id::text, event_type, payload, attempts
    FROM outbox_event
    WHERE status = 'pending' AND next_attempt_at <= ${now.toISOString()}::timestamptz
    ORDER BY created_at
    LIMIT 20
  `;
  let delivered = 0;
  let failed = 0;
  for (const event of events) {
    const subscriptions = await db.$queryRaw<Array<{ url: string; secret: string }>>`
      SELECT url, secret
      FROM webhook_subscription
      WHERE tenant_id = ${event.tenant_id}::uuid
        AND active = true
        AND ${event.event_type} = ANY(events)
    `;
    const body = JSON.stringify({ id: event.id, type: event.event_type, payload: event.payload });
    const timestamp = now.toISOString();
    let ok = subscriptions.length === 0;
    for (const subscription of subscriptions) {
      const sent = await deliver({
        url: subscription.url,
        body,
        headers: {
          "X-Inkfish-Event": event.event_type,
          "X-Inkfish-Event-Id": event.id,
          "X-Inkfish-Timestamp": timestamp,
          "X-Inkfish-Signature": signWebhook(subscription.secret, timestamp, body),
        },
      });
      ok = ok && sent;
    }
    if (ok) {
      await db.$executeRaw`UPDATE outbox_event SET status = 'delivered' WHERE id = ${event.id}::uuid`;
      delivered += 1;
      continue;
    }
    const attempts = event.attempts + 1;
    if (attempts >= 8) {
      await db.$executeRaw`UPDATE outbox_event SET status = 'failed', attempts = ${attempts} WHERE id = ${event.id}::uuid`;
      failed += 1;
      continue;
    }
    const next = nextAttemptAt(attempts, now).toISOString();
    await db.$executeRaw`
      UPDATE outbox_event
      SET attempts = ${attempts}, next_attempt_at = ${next}::timestamptz
      WHERE id = ${event.id}::uuid
    `;
    failed += 1;
  }
  return { delivered, failed };
}
