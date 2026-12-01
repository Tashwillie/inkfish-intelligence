"use server";

import { cookies } from "next/headers";
import { sessionCookieName } from "../../lib/session";
import type { DailyLogDraftPayload } from "../../lib/offline/types";

type ServerDraft = {
  id: string;
  currentVersion: number;
  status: string;
  body: Record<string, unknown>;
};

export async function syncCreateDraft(payload: DailyLogDraftPayload): Promise<ServerDraft> {
  return apiJson("/logs", {
    method: "POST",
    body: JSON.stringify(toApiBody(payload)),
  });
}

export async function syncUpdateDraft(serverId: string, payload: DailyLogDraftPayload): Promise<ServerDraft> {
  return apiJson(`/logs/${serverId}`, {
    method: "PUT",
    body: JSON.stringify(toApiBody(payload)),
  });
}

export async function syncGetDraft(serverId: string): Promise<ServerDraft | null> {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) return null;
  const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/logs/${serverId}`, {
    headers: { authorization: `Bearer ${sealed}` },
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Could not read the draft on the server.");
  return (await response.json()) as ServerDraft;
}

function toApiBody(payload: DailyLogDraftPayload) {
  return {
    childId: payload.childId,
    occurredAt: payload.occurredAt,
    whatHappened: payload.whatHappened,
    childWords: payload.childWords,
    staffPresent: payload.staffPresent,
    notes: payload.notes,
    standards: payload.standards,
  };
}

async function apiJson(path: string, init: RequestInit): Promise<ServerDraft> {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) throw new Error("Sign in again to sync.");
  const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${sealed}`,
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const message = typeof payload.message === "string" ? payload.message : "Sync failed.";
    throw new Error(message);
  }
  return payload as unknown as ServerDraft;
}
