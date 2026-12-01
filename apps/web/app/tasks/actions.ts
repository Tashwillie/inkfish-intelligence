"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function createTaskAction(formData: FormData) {
  const body = {
    title: String(formData.get("title") ?? ""),
    homeId: String(formData.get("homeId") ?? ""),
    childId: String(formData.get("childId") ?? "") || undefined,
    source: String(formData.get("source") ?? "manual"),
    priority: String(formData.get("priority") ?? "medium"),
    dueAt: toIso(String(formData.get("dueAt") ?? "")) || undefined,
    notes: String(formData.get("notes") ?? ""),
  };
  const created = await apiJson("/tasks", { method: "POST", body: JSON.stringify(body) });
  if (!created.ok) redirect(`/tasks/new?error=${encodeURIComponent(created.error)}`);
  redirect("/tasks?flash=created");
}

export async function completeTaskAction(formData: FormData) {
  const taskId = String(formData.get("taskId") ?? "");
  const result = await apiJson(`/tasks/${taskId}/complete`, { method: "POST", body: "{}" });
  if (!result.ok) redirect(`/tasks?error=${encodeURIComponent(result.error)}`);
  redirect("/tasks?flash=done");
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
