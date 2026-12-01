"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../../lib/session";

export async function requestSummaryAction(formData: FormData) {
  const homeId = String(formData.get("homeId") ?? "");
  const kind = String(formData.get("kind") ?? "shift");
  const back = String(formData.get("back") ?? "/ai/drafts");
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect(`${back}?error=Sign%20in%20again%20to%20continue.`);
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/ai/drafts/summaries`, {
      method: "POST",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify({ homeId, kind }),
      cache: "no-store",
    });
    if (!response.ok) redirect(`${back}?error=The%20summary%20could%20not%20be%20drafted.`);
  } catch {
    redirect(`${back}?error=The%20service%20could%20not%20be%20reached.`);
  }
  redirect("/ai/drafts?flash=summary");
}
