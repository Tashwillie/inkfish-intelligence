"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function administerMedicationAction(formData: FormData) {
  const outcome = String(formData.get("outcome") ?? "given");
  const body = {
    childId: String(formData.get("childId") ?? ""),
    occurredAt: toIso(String(formData.get("occurredAt") ?? "")),
    medicationName: String(formData.get("medicationName") ?? ""),
    dose: String(formData.get("dose") ?? ""),
    outcome,
    givenBy: String(formData.get("givenBy") ?? ""),
    secondChecker: String(formData.get("secondChecker") ?? ""),
    scheduledAt: toIso(String(formData.get("scheduledAt") ?? "")) || undefined,
    isPrn: formData.get("isPrn") === "true" || outcome === "prn",
    reason: String(formData.get("reason") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  };
  const tab = String(formData.get("tab") ?? "today");
  const result = await apiJson("/medication", { method: "POST", body: JSON.stringify(body) });
  if (!result.ok) {
    redirect(`/medication?tab=${encodeURIComponent(tab)}&error=${encodeURIComponent(result.error)}`);
  }
  const flash = outcome === "error" ? "error" : outcome === "prn" ? "prn" : "given";
  redirect(`/medication?tab=${encodeURIComponent(tab)}&flash=${flash}`);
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
            ? payload.message.join(" ")
            : "That action could not be completed.";
      return { ok: false, error: message };
    }
    return { ok: true, data: payload };
  } catch {
    return { ok: false, error: "The service could not be reached." };
  }
}
