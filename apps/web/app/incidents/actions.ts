"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function saveIncidentDraft(formData: FormData) {
  const body = bodyFromForm(formData);
  const result = await apiJson("/incidents", { method: "POST", body: JSON.stringify(body) });
  if (!result.ok) redirect(`/incidents/new?error=${encodeURIComponent(result.error)}&type=${body.type}`);
  redirect(`/incidents?flash=saved`);
}

export async function createAndSubmitIncident(formData: FormData) {
  const body = bodyFromForm(formData);
  const created = await apiJson("/incidents", { method: "POST", body: JSON.stringify(body) });
  if (!created.ok) {
    redirect(`/incidents/new?error=${encodeURIComponent(created.error)}&type=${body.type}`);
  }
  const id = typeof created.data.id === "string" ? created.data.id : "";
  if (!id) redirect(`/incidents/new?error=${encodeURIComponent("The record could not be saved.")}`);
  const submitted = await apiJson(`/incidents/${id}/submit`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!submitted.ok) redirect(`/incidents/new?error=${encodeURIComponent(submitted.error)}`);
  redirect(`/incidents/${id}?flash=submitted`);
}

export async function signIncidentAction(recordId: string) {
  const result = await apiJson(`/incidents/${recordId}/sign`, { method: "POST", body: "{}" });
  if (!result.ok) redirect(`/incidents/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/incidents/${recordId}?flash=signed`);
}

export async function addNotificationAction(formData: FormData) {
  const recordId = String(formData.get("recordId") ?? "");
  const body = {
    recipient: String(formData.get("recipient") ?? ""),
    method: String(formData.get("method") ?? ""),
    sentAt: toIso(String(formData.get("sentAt") ?? "")),
    notes: String(formData.get("notes") ?? ""),
    notifiedUserId: String(formData.get("notifiedUserId") ?? "") || undefined,
    acknowledgedAt: String(formData.get("acknowledgedAt") ?? "")
      ? toIso(String(formData.get("acknowledgedAt") ?? ""))
      : undefined,
  };
  const result = await apiJson(`/incidents/${recordId}/notifications`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!result.ok) redirect(`/incidents/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/incidents/${recordId}?flash=notified`);
}

function bodyFromForm(formData: FormData) {
  const type = String(formData.get("type") ?? "incident");
  const durationRaw = String(formData.get("durationMinutes") ?? "");
  return {
    type,
    childId: String(formData.get("childId") ?? ""),
    occurredAt: toIso(String(formData.get("occurredAt") ?? "")),
    whatHappened: String(formData.get("whatHappened") ?? ""),
    severity: String(formData.get("severity") ?? "") || undefined,
    location: String(formData.get("location") ?? ""),
    actionsTaken: String(formData.get("actionsTaken") ?? ""),
    peopleNotified: String(formData.get("peopleNotified") ?? ""),
    technique: String(formData.get("technique") ?? ""),
    durationMinutes: durationRaw ? Number(durationRaw) : undefined,
    injuries: String(formData.get("injuries") ?? ""),
    debrief: String(formData.get("debrief") ?? ""),
    reportedAt: toIso(String(formData.get("reportedAt") ?? "")) || undefined,
    returnedAt: toIso(String(formData.get("returnedAt") ?? "")) || undefined,
    riskLevel: String(formData.get("riskLevel") ?? "") || undefined,
    agenciesNotified: String(formData.get("agenciesNotified") ?? ""),
    notes: String(formData.get("notes") ?? ""),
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
