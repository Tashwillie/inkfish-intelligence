"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function bookSupervisionAction(formData: FormData) {
  const heldRaw = String(formData.get("heldAt") ?? "").trim();
  const body = {
    staffId: String(formData.get("staffId") ?? ""),
    supervisorId: String(formData.get("supervisorId") ?? ""),
    nextDue: String(formData.get("nextDue") ?? ""),
    heldAt: heldRaw ? toIso(heldRaw) : null,
  };
  const created = await apiJson("/supervision", { method: "POST", body: JSON.stringify(body) });
  if (!created.ok) redirect(`/supervision?error=${encodeURIComponent(created.error)}`);
  const id = typeof created.data.id === "string" ? created.data.id : "";
  redirect(id ? `/supervision?id=${id}&flash=booked` : "/supervision?flash=booked");
}

export async function saveSupervisionNotesAction(formData: FormData) {
  const supervisionId = String(formData.get("supervisionId") ?? "");
  const heldRaw = String(formData.get("heldAt") ?? "").trim();
  const body = {
    nextDue: String(formData.get("nextDue") ?? ""),
    heldAt: heldRaw ? toIso(heldRaw) : null,
    notes: {
      wellbeing: String(formData.get("wellbeing") ?? ""),
      practice: String(formData.get("practice") ?? ""),
      safeguarding: String(formData.get("safeguarding") ?? ""),
      learning: String(formData.get("learning") ?? ""),
      actions: String(formData.get("actions") ?? ""),
    },
  };
  const saved = await apiJson(`/supervision/${supervisionId}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
  if (!saved.ok) {
    redirect(`/supervision?id=${encodeURIComponent(supervisionId)}&error=${encodeURIComponent(saved.error)}`);
  }
  redirect(`/supervision?id=${encodeURIComponent(supervisionId)}&flash=saved`);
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
          : Array.isArray(payload.message)
            ? String(payload.message[0] ?? "That action could not be completed.")
            : "That action could not be completed.";
      return { ok: false, error: message };
    }
    return { ok: true, data: payload };
  } catch {
    return { ok: false, error: "The service could not be reached." };
  }
}
