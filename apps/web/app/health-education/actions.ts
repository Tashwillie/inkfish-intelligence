"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function createAndSubmitHealthEducation(formData: FormData) {
  const body = bodyFromForm(formData);
  const created = await apiJson("/health-education", { method: "POST", body: JSON.stringify(body) });
  if (!created.ok) {
    redirect(`/health-education/new?error=${encodeURIComponent(created.error)}&type=${body.type}`);
  }
  const id = typeof created.data.id === "string" ? created.data.id : "";
  if (!id) redirect(`/health-education/new?error=${encodeURIComponent("The note could not be saved.")}`);
  const submitted = await apiJson(`/health-education/${id}/submit`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!submitted.ok) redirect(`/health-education/new?error=${encodeURIComponent(submitted.error)}`);
  redirect(`/health-education/${id}?flash=submitted`);
}

export async function signHealthEducationAction(recordId: string) {
  const result = await apiJson(`/health-education/${recordId}/sign`, { method: "POST", body: "{}" });
  if (!result.ok) redirect(`/health-education/${recordId}?error=${encodeURIComponent(result.error)}`);
  redirect(`/health-education/${recordId}?flash=signed`);
}

function bodyFromForm(formData: FormData) {
  return {
    type: String(formData.get("type") ?? "health"),
    childId: String(formData.get("childId") ?? ""),
    occurredAt: toIso(String(formData.get("occurredAt") ?? "")),
    whatHappened: String(formData.get("whatHappened") ?? ""),
    appointmentType: String(formData.get("appointmentType") ?? ""),
    outcome: String(formData.get("outcome") ?? ""),
    setting: String(formData.get("setting") ?? ""),
    attendance: String(formData.get("attendance") ?? "") || undefined,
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
