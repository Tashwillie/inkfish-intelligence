"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../../lib/session";

export async function createClientAction(formData: FormData) {
  await post("/api-clients", {
    name: String(formData.get("name") ?? ""),
    scopes: String(formData.get("scopes") ?? "")
      .split(/[\s,]+/)
      .filter(Boolean),
  });
}

export async function createWebhookAction(formData: FormData) {
  await post("/webhooks", {
    url: String(formData.get("url") ?? ""),
    events: String(formData.get("events") ?? "")
      .split(/[\s,]+/)
      .filter(Boolean),
    secret: String(formData.get("signingKey") ?? ""),
  });
}

export async function allowMcpAction(formData: FormData) {
  await post("/mcp/allow", { clientKey: String(formData.get("clientKey") ?? "") });
}

async function post(path: string, body: unknown) {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect("/admin/integrations?error=Sign%20in%20again%20to%20continue.");
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) redirect("/admin/integrations?error=That%20could%20not%20be%20saved.");
  } catch {
    redirect("/admin/integrations?error=The%20service%20could%20not%20be%20reached.");
  }
  redirect("/admin/integrations");
}
