"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function createAndSubmitSafeguarding(formData: FormData) {
  const body = bodyFromForm(formData);
  const created = await apiJson("/safeguarding", { method: "POST", body: JSON.stringify(body) });
  if (!created.ok) {
    redirect(`/safeguarding/new?error=${encodeURIComponent(created.error)}&type=${body.type}`);
  }
  const id = typeof created.data.id === "string" ? created.data.id : "";
  if (!id) redirect(`/safeguarding/new?error=${encodeURIComponent("The record could not be saved.")}`);
  const submitted = await apiJson(`/safeguarding/${id}/submit`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!submitted.ok) redirect(`/safeguarding/new?error=${encodeURIComponent(submitted.error)}`);
  redirect(`/safeguarding/${id}?flash=submitted`);
}

export async function signSafeguardingAction(recordId: string) {
  const result = await apiJson(`/safeguarding/${recordId}/sign`, { method: "POST", body: "{}" });
  if (!result.ok) redirect(`/safeguarding/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/safeguarding/${recordId}?flash=signed`);
}

export async function raiseFlagsAction(formData: FormData) {
  const recordId = String(formData.get("recordId") ?? "");
  const namedPersonIds = formData
    .getAll("namedPersonIds")
    .map((value) => String(value))
    .filter(Boolean);
  const notes = String(formData.get("notes") ?? "");
  const result = await apiJson(`/safeguarding/${recordId}/flags`, {
    method: "POST",
    body: JSON.stringify({ namedPersonIds, notes }),
  });
  if (!result.ok) redirect(`/safeguarding/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/safeguarding/${recordId}?flash=flagged`);
}

export async function acknowledgeFlagAction(formData: FormData) {
  const recordId = String(formData.get("recordId") ?? "");
  const flagId = String(formData.get("flagId") ?? "");
  const result = await apiJson(`/safeguarding/${recordId}/flags/${flagId}/acknowledge`, {
    method: "POST",
    body: "{}",
  });
  if (!result.ok) redirect(`/safeguarding/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/safeguarding/${recordId}?flash=acked`);
}

function bodyFromForm(formData: FormData) {
  return {
    type: String(formData.get("type") ?? "safeguarding_concern"),
    childId: String(formData.get("childId") ?? ""),
    occurredAt: toIso(String(formData.get("occurredAt") ?? "")),
    whatHappened: String(formData.get("whatHappened") ?? ""),
    category: String(formData.get("category") ?? "") || undefined,
    about: String(formData.get("about") ?? ""),
    referredTo: String(formData.get("referredTo") ?? ""),
    owner: String(formData.get("owner") ?? ""),
    progress: String(formData.get("progress") ?? "") || undefined,
    complainant: String(formData.get("complainant") ?? ""),
    stage: String(formData.get("stage") ?? "") || undefined,
    kind: String(formData.get("kind") ?? "") || undefined,
    dueAt: toIso(String(formData.get("dueAt") ?? "")) || undefined,
    notes: String(formData.get("notes") ?? ""),
    namedPersonIds: formData
      .getAll("namedPersonIds")
      .map((value) => String(value))
      .filter(Boolean),
  };
}

function toIso(value: string): string {
  if (!value) return "";
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return value;
  return new Date(parsed).toISOString();
}

async function apiJson(
  path: string,
  init: RequestInit,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string }> {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) return { ok: false, error: "Sign in again to continue." };
  try {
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
      const message =
        typeof payload.message === "string"
          ? payload.message
          : "That action could not be completed.";
      return { ok: false, error: message };
    }
    return { ok: true, data: payload };
  } catch {
    return { ok: false, error: "The service could not be reached." };
  }
}
