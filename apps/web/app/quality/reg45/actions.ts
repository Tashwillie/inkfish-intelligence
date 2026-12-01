"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../../lib/session";

export async function requestReg45Action(formData: FormData) {
  const homeId = String(formData.get("homeId") ?? "");
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect("/quality/reg45?error=Sign%20in%20again%20to%20continue.");
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/ai/drafts/reg45`, {
      method: "POST",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify({ homeId }),
      cache: "no-store",
    });
    if (!response.ok) redirect(`/quality/reg45?homeId=${encodeURIComponent(homeId)}&error=The%20draft%20could%20not%20be%20created.`);
  } catch {
    redirect(`/quality/reg45?homeId=${encodeURIComponent(homeId)}&error=The%20service%20could%20not%20be%20reached.`);
  }
  redirect(`/quality/reg45?homeId=${encodeURIComponent(homeId)}&flash=drafted`);
}
