"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../../lib/session";

export async function recordAgreementAction(formData: FormData) {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect("/portal/agreements?error=Sign%20in%20again%20to%20continue.");
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/agreements`, {
      method: "POST",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify({
        authorityId: String(formData.get("authorityId") ?? ""),
        signedOn: String(formData.get("signedOn") ?? ""),
        expiresOn: String(formData.get("expiresOn") ?? ""),
        reference: String(formData.get("reference") ?? ""),
      }),
      cache: "no-store",
    });
    if (!response.ok) redirect("/portal/agreements?error=The%20signature%20could%20not%20be%20recorded.");
  } catch {
    redirect("/portal/agreements?error=The%20service%20could%20not%20be%20reached.");
  }
  redirect("/portal/agreements");
}
