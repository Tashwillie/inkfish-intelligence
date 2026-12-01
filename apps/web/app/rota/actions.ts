"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function addShiftAction(formData: FormData) {
  const weekStart = String(formData.get("weekStart") ?? "");
  const homeId = String(formData.get("homeId") ?? "");
  const body = {
    homeId,
    staffId: String(formData.get("staffId") ?? ""),
    startsAt: toIso(String(formData.get("startsAt") ?? "")),
    endsAt: toIso(String(formData.get("endsAt") ?? "")),
  };
  const created = await apiJson("/rota/shifts", { method: "POST", body: JSON.stringify(body) });
  if (!created.ok) redirect(rotaPath(weekStart, homeId, { error: created.error }));
  redirect(rotaPath(weekStart, homeId, { flash: "shift" }));
}

export async function createLeaveAction(formData: FormData) {
  const weekStart = String(formData.get("weekStart") ?? "");
  const homeId = String(formData.get("homeId") ?? "");
  const body = {
    staffId: String(formData.get("staffId") ?? ""),
    startsOn: String(formData.get("startsOn") ?? ""),
    endsOn: String(formData.get("endsOn") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  };
  const created = await apiJson("/leave", { method: "POST", body: JSON.stringify(body) });
  if (!created.ok) redirect(rotaPath(weekStart, homeId, { error: created.error }));
  redirect(rotaPath(weekStart, homeId, { flash: "leave" }));
}

export async function decideLeaveAction(formData: FormData) {
  const weekStart = String(formData.get("weekStart") ?? "");
  const homeId = String(formData.get("homeId") ?? "");
  const leaveId = String(formData.get("leaveId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const result = await apiJson(`/leave/${leaveId}/${decision}`, { method: "POST", body: "{}" });
  if (!result.ok) redirect(rotaPath(weekStart, homeId, { error: result.error }));
  redirect(rotaPath(weekStart, homeId, { flash: "decided" }));
}

export async function importCsvAction(formData: FormData) {
  const weekStart = String(formData.get("weekStart") ?? "");
  const homeId = String(formData.get("homeId") ?? "");
  const csv = String(formData.get("csv") ?? "");
  const report = await apiJson("/rota/import", { method: "POST", body: JSON.stringify({ csv }) });
  if (!report.ok) redirect(rotaPath(weekStart, homeId, { error: report.error }));
  const written = report.data.written === true;
  const encoded = Buffer.from(JSON.stringify(report.data), "utf8").toString("base64url");
  redirect(rotaPath(weekStart, homeId, { flash: written ? "imported" : "import-failed", report: encoded }));
}

function rotaPath(
  weekStart: string,
  homeId: string,
  extras: { flash?: string; error?: string; report?: string },
): string {
  const query = new URLSearchParams();
  if (weekStart) query.set("weekStart", weekStart);
  if (homeId) query.set("homeId", homeId);
  if (extras.flash) query.set("flash", extras.flash);
  if (extras.error) query.set("error", extras.error);
  if (extras.report) query.set("report", extras.report);
  const text = query.toString();
  return text ? `/rota?${text}` : "/rota";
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
