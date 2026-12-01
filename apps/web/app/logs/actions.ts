"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function saveDraftLog(formData: FormData) {
  const result = await postLog("/logs", formData, "PUT");
  if (!result.ok) redirect(`/logs/new?error=${encodeURIComponent(result.error)}`);
  redirect(`/logs?flash=saved`);
}

export async function createAndSubmitLog(formData: FormData) {
  const created = await postLog("/logs", formData, "POST");
  if (!created.ok) redirect(`/logs/new?error=${encodeURIComponent(created.error)}`);
  const submitted = await apiJson(`/logs/${created.id}/submit`, {
    method: "POST",
    body: JSON.stringify(bodyFromForm(formData)),
  });
  if (!submitted.ok) redirect(`/logs/new?error=${encodeURIComponent(submitted.error)}`);
  redirect(`/logs?status=awaiting&flash=submitted`);
}

export async function signLogAction(recordId: string) {
  const result = await apiJson(`/logs/${recordId}/sign`, { method: "POST", body: "{}" });
  if (!result.ok) redirect(`/logs?status=awaiting&error=${encodeURIComponent(result.error)}`);
  redirect(`/logs?status=signed&flash=signed`);
}

async function postLog(
  path: string,
  formData: FormData,
  _method: "POST" | "PUT",
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const body = bodyFromForm(formData);
  const result = await apiJson(path, { method: "POST", body: JSON.stringify(body) });
  if (!result.ok) return result;
  const id = typeof result.data.id === "string" ? result.data.id : "";
  if (!id) return { ok: false, error: "The log could not be saved." };
  return { ok: true, id };
}

function bodyFromForm(formData: FormData) {
  const standards = formData
    .getAll("standards")
    .filter((value): value is string => typeof value === "string");
  return {
    childId: String(formData.get("childId") ?? ""),
    occurredAt: toIso(String(formData.get("occurredAt") ?? "")),
    whatHappened: String(formData.get("whatHappened") ?? ""),
    childWords: String(formData.get("childWords") ?? ""),
    staffPresent: String(formData.get("staffPresent") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    standards,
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
          : "That log could not be saved.";
      return { ok: false, error: message };
    }
    return { ok: true, data: payload };
  } catch {
    return { ok: false, error: "That log could not be saved." };
  }
}
