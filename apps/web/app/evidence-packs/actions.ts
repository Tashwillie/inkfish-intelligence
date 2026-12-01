"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function createPackAction(formData: FormData) {
  const childId = String(formData.get("childId") ?? "");
  const periodStart = String(formData.get("periodStart") ?? "");
  const periodEnd = String(formData.get("periodEnd") ?? "");
  const recordIds = String(formData.get("recordIds") ?? "")
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect("/evidence-packs?error=Sign%20in%20again%20to%20continue.");
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/evidence-packs`, {
      method: "POST",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify({ childId, periodStart, periodEnd, recordIds }),
      cache: "no-store",
    });
    if (!response.ok) redirect("/evidence-packs?error=The%20pack%20could%20not%20be%20created.");
  } catch {
    redirect("/evidence-packs?error=The%20service%20could%20not%20be%20reached.");
  }
  redirect("/evidence-packs?flash=created");
}

export async function approvePackAction(formData: FormData) {
  await postPack(String(formData.get("packId") ?? ""), "approve", {});
}

export async function sharePackAction(formData: FormData) {
  await postPack(String(formData.get("packId") ?? ""), "share", {
    authorityId: String(formData.get("authorityId") ?? ""),
  });
}

async function postPack(packId: string, action: "approve" | "share", body: Record<string, string>) {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect("/evidence-packs?error=Sign%20in%20again%20to%20continue.");
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/evidence-packs/${packId}/${action}`, {
      method: "POST",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) redirect(`/evidence-packs?error=The%20pack%20could%20not%20be%20${action === "approve" ? "approved" : "shared"}.`);
  } catch {
    redirect("/evidence-packs?error=The%20service%20could%20not%20be%20reached.");
  }
  redirect("/evidence-packs");
}
