"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../../lib/session";

export async function logVisitAction(formData: FormData) {
  const saved = await send("/compliance/reg44", {
    homeId: String(formData.get("homeId") ?? ""),
    visitedOn: String(formData.get("visitedOn") ?? ""),
    visitorName: String(formData.get("visitorName") ?? ""),
    visitType: String(formData.get("visitType") ?? "unannounced"),
    childrenSpokenTo: Number(formData.get("childrenSpokenTo") ?? 0),
    childrenLivingThere: Number(formData.get("childrenLivingThere") ?? 0),
    reportReceivedOn: String(formData.get("reportReceivedOn") ?? ""),
    sentToOfstedOn: String(formData.get("sentToOfstedOn") ?? ""),
  });
  if (!saved.ok) redirect(`/quality/reg44?error=${encodeURIComponent(saved.error)}`);
  redirect("/quality/reg44?flash=logged");
}

export async function addRecommendationAction(formData: FormData) {
  const visitId = String(formData.get("visitId") ?? "");
  const saved = await send(`/compliance/reg44/${visitId}/recommendations`, {
    body: String(formData.get("body") ?? ""),
    standardCode: String(formData.get("standardCode") ?? "QS1"),
    dueOn: String(formData.get("dueOn") ?? ""),
  });
  if (!saved.ok) redirect(`/quality/reg44?error=${encodeURIComponent(saved.error)}`);
  redirect("/quality/reg44?flash=recommendation");
}

async function send(path: string, body: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) return { ok: false, error: "Sign in again to continue." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { message?: unknown };
      return { ok: false, error: typeof payload.message === "string" ? payload.message : "That could not be saved." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "The service could not be reached." };
  }
}
