"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function startMissingEpisode(formData: FormData) {
  const body = {
    childId: String(formData.get("childId") ?? ""),
    occurredAt: toIso(String(formData.get("occurredAt") ?? "")),
    reportedAt: toIso(String(formData.get("reportedAt") ?? formData.get("occurredAt") ?? "")),
    whatHappened: String(formData.get("whatHappened") ?? ""),
    riskLevel: String(formData.get("riskLevel") ?? "high"),
    description: String(formData.get("description") ?? ""),
    lastSeenWearing: String(formData.get("lastSeenWearing") ?? ""),
    likelyPlaces: String(formData.get("likelyPlaces") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    riskFactors: String(formData.get("riskFactors") ?? ""),
  };
  const result = await apiJson("/missing", { method: "POST", body: JSON.stringify(body) });
  if (!result.ok) redirect(`/missing/new?error=${encodeURIComponent(result.error)}`);
  const id = typeof result.data.id === "string" ? result.data.id : "";
  if (!id) redirect(`/missing/new?error=${encodeURIComponent("The episode could not be started.")}`);
  redirect(`/missing/${id}`);
}

export async function completeStepAction(formData: FormData) {
  const recordId = String(formData.get("recordId") ?? "");
  const stepId = String(formData.get("stepId") ?? "");
  const note = String(formData.get("note") ?? "");
  const result = await apiJson(`/missing/${recordId}/steps`, {
    method: "POST",
    body: JSON.stringify({ stepId, note }),
  });
  if (!result.ok) redirect(`/missing/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/missing/${recordId}?flash=step`);
}

export async function addUpdateAction(formData: FormData) {
  const recordId = String(formData.get("recordId") ?? "");
  const text = String(formData.get("text") ?? "");
  const result = await apiJson(`/missing/${recordId}/updates`, {
    method: "POST",
    body: JSON.stringify({ text }),
  });
  if (!result.ok) redirect(`/missing/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/missing/${recordId}?flash=update`);
}

export async function markReturnedAction(formData: FormData) {
  const recordId = String(formData.get("recordId") ?? "");
  const note = String(formData.get("note") ?? "");
  const result = await apiJson(`/missing/${recordId}/return`, {
    method: "POST",
    body: JSON.stringify({ note }),
  });
  if (!result.ok) redirect(`/missing/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/missing/${recordId}?flash=returned`);
}

export async function savePolicePackAction(formData: FormData) {
  const recordId = String(formData.get("recordId") ?? "");
  const body = {
    description: String(formData.get("description") ?? ""),
    lastSeenWearing: String(formData.get("lastSeenWearing") ?? ""),
    likelyPlaces: String(formData.get("likelyPlaces") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    riskFactors: String(formData.get("riskFactors") ?? ""),
  };
  const result = await apiJson(`/missing/${recordId}/police-pack`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
  if (!result.ok) redirect(`/missing/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/missing/${recordId}?flash=pack`);
}

export async function signMissingAction(recordId: string) {
  const result = await apiJson(`/missing/${recordId}/sign`, { method: "POST", body: "{}" });
  if (!result.ok) redirect(`/missing/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/missing?tab=closed&flash=signed`);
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
