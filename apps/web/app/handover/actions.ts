"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function createAndSubmitHandover(formData: FormData) {
  const body = bodyFromForm(formData);
  const created = await apiJson("/handover", { method: "POST", body: JSON.stringify(body) });
  if (!created.ok) {
    redirect(`/handover/new?error=${encodeURIComponent(created.error)}`);
  }
  const id = typeof created.data.id === "string" ? created.data.id : "";
  if (!id) redirect(`/handover/new?error=${encodeURIComponent("The handover could not be saved.")}`);
  const submitted = await apiJson(`/handover/${id}/submit`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!submitted.ok) redirect(`/handover/new?error=${encodeURIComponent(submitted.error)}`);
  redirect(`/handover/${id}?flash=submitted`);
}

export async function signHandoverAction(recordId: string) {
  const result = await apiJson(`/handover/${recordId}/sign`, { method: "POST", body: "{}" });
  if (!result.ok) redirect(`/handover/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/handover/${recordId}?flash=signed`);
}

function bodyFromForm(formData: FormData) {
  return {
    homeId: String(formData.get("homeId") ?? ""),
    childId: String(formData.get("childId") ?? "") || undefined,
    occurredAt: toIso(String(formData.get("occurredAt") ?? "")),
    summary: String(formData.get("summary") ?? ""),
    risks: String(formData.get("risks") ?? ""),
    tasks: String(formData.get("tasks") ?? ""),
    fromShift: String(formData.get("fromShift") ?? ""),
    toShift: String(formData.get("toShift") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    checks: {
      medicationCounted: formData.get("medicationCounted") === "on",
      keysHanded: formData.get("keysHanded") === "on",
      pettyCash: formData.get("pettyCash") === "on",
      sharpsLocked: formData.get("sharpsLocked") === "on",
      doorAlarm: formData.get("doorAlarm") === "on",
      vehicleKeys: formData.get("vehicleKeys") === "on",
    },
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
        typeof payload.message === "string" ? payload.message : "That action could not be completed.";
      return { ok: false, error: message };
    }
    return { ok: true, data: payload };
  } catch {
    return { ok: false, error: "The service could not be reached." };
  }
}
