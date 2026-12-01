// T-094. FR-INT-5. DECISION-15.
// Queue email for SES in eu-west-2. Do not call SES until credentials exist.
// SMS is refused: no UK provider has been chosen.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";

const properName = /\b[A-Z][a-z]+ [A-Z][a-z]+\b/;

export class MessageRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MessageRejected";
  }
}

export function assertNoPersonName(text: string) {
  if (properName.test(text)) throw new MessageRejected("Do not put a person's name in a message.");
}

export function sendSms(): never {
  throw new MessageRejected("SMS is not sent. No UK provider has been chosen.");
}

export async function queueEmail(
  db: RequestDb,
  context: RequestContext,
  input: { to: string; subject: string; body: string },
): Promise<{ id: string; status: "queued" }> {
  if (context.role !== "responsible_individual" && context.role !== "tenant_admin") {
    throw new AccessDeniedError();
  }
  if (!input.to.endsWith(".test") && !input.to.includes("@")) throw new MessageRejected("Use an email address.");
  assertNoPersonName(`${input.subject} ${input.body}`);
  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO email_message (id, tenant_id, to_address, subject, body, created_by)
    VALUES (${id}::uuid, ${context.tenantId}::uuid, ${input.to}, ${input.subject}, ${input.body}, ${context.userId}::uuid)
  `;
  return { id, status: "queued" };
}
