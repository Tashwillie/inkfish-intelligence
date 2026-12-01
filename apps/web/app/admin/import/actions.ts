"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../../lib/session";

export async function createImportAction(formData: FormData) {
  const type = String(formData.get("type") ?? "");
  const csv = String(formData.get("csv") ?? "");
  const fileName = String(formData.get("fileName") ?? "").trim();
  const body: Record<string, string> = { type, csv };
  if (fileName) body.fileName = fileName;

  const created = await apiJson("/imports", { method: "POST", body: JSON.stringify(body) });
  if (!created.ok) redirect(importPath({ error: created.error }));
  const id = typeof created.data.id === "string" ? created.data.id : "";
  if (!id) redirect(importPath({ error: "The import could not be created." }));
  redirect(importPath({ importId: id, flash: "validated" }));
}

export async function confirmImportAction(formData: FormData) {
  const importId = String(formData.get("importId") ?? "");
  if (!importId) redirect(importPath({ error: "Choose an import to confirm." }));
  const confirmed = await apiJson(`/imports/${importId}/confirm`, {
    method: "POST",
    body: "{}",
  });
  if (!confirmed.ok) redirect(importPath({ importId, error: confirmed.error }));
  redirect(importPath({ importId, flash: "confirmed" }));
}

function importPath(extras: { importId?: string; flash?: string; error?: string }): string {
  const query = new URLSearchParams();
  if (extras.importId) query.set("importId", extras.importId);
  if (extras.flash) query.set("flash", extras.flash);
  if (extras.error) query.set("error", extras.error);
  const text = query.toString();
  return text ? `/admin/import?${text}` : "/admin/import";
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
