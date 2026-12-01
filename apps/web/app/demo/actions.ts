"use server";

import { redirect } from "next/navigation";

export async function bookDemoAction(formData: FormData) {
  const url = process.env.ZOHO_WEBHOOK_URL;
  if (!url) redirect("/demo?status=not-connected");
  if (!url.startsWith("https://")) redirect("/demo?status=not-connected");
  const payload = {
    name: String(formData.get("name") ?? "").slice(0, 120),
    email: String(formData.get("email") ?? "").slice(0, 200),
    organisation: String(formData.get("organisation") ?? "").slice(0, 160),
    message: String(formData.get("message") ?? "").slice(0, 1000),
  };
  if (!payload.name || !payload.email.includes("@") || !payload.organisation) {
    redirect("/demo?status=check");
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    if (!response.ok) redirect("/demo?status=not-connected");
  } catch {
    redirect("/demo?status=not-connected");
  }
  redirect("/demo?status=sent");
}
