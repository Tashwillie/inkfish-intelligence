"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../../lib/session";

export async function saveThresholdAction(formData: FormData) {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect("/admin/settings?error=Sign%20in%20again%20to%20continue.");
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/compliance/thresholds`, {
      method: "PUT",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify({
        code: String(formData.get("code") ?? ""),
        valueInt: Number(formData.get("valueInt") ?? ""),
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { message?: unknown };
      const message = typeof payload.message === "string" ? payload.message : "That threshold could not be saved.";
      redirect(`/admin/settings?error=${encodeURIComponent(message)}`);
    }
  } catch {
    redirect("/admin/settings?error=The%20service%20could%20not%20be%20reached.");
  }
  redirect("/admin/settings?flash=saved");
}

export async function saveAiAction(formData: FormData) {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect("/admin/settings?error=Sign%20in%20again%20to%20continue.");
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/settings/ai`, {
      method: "PUT",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify({ aiEnabled: String(formData.get("aiEnabled") ?? "") === "true" }),
      cache: "no-store",
    });
    if (!response.ok) redirect("/admin/settings?error=The%20AI%20setting%20could%20not%20be%20saved.");
  } catch {
    redirect("/admin/settings?error=The%20service%20could%20not%20be%20reached.");
  }
  redirect("/admin/settings");
}
