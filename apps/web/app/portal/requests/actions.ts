"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../../lib/session";

export async function sendRequestAction(formData: FormData) {
  await postRequest("/portal/requests", {
    evidencePackId: String(formData.get("evidencePackId") ?? ""),
    message: String(formData.get("message") ?? ""),
  });
}

export async function replyRequestAction(formData: FormData) {
  await postRequest("/portal/requests/reply", {
    evidencePackId: String(formData.get("evidencePackId") ?? ""),
    message: String(formData.get("message") ?? ""),
  });
}

async function postRequest(path: string, body: { evidencePackId: string; message: string }) {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect("/portal/requests?error=Sign%20in%20again%20to%20continue.");
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) redirect("/portal/requests?error=The%20message%20could%20not%20be%20sent.");
  } catch {
    redirect("/portal/requests?error=The%20service%20could%20not%20be%20reached.");
  }
  redirect("/portal/requests");
}
