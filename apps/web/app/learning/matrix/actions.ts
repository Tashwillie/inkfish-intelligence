"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../../lib/session";

export async function recordQualificationAction(formData: FormData) {
  const body = {
    staffId: String(formData.get("staffId") ?? ""),
    type: String(formData.get("type") ?? ""),
    achievedAt: String(formData.get("achievedAt") ?? ""),
  };
  const saved = await apiJson("/training/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!saved.ok) redirect(matrixPath({ error: saved.error }));
  redirect(matrixPath({ flash: "recorded" }));
}

export async function uploadEvidenceAction(formData: FormData) {
  const qualificationId = String(formData.get("qualificationId") ?? "");
  const file = formData.get("file");
  if (!qualificationId) redirect(matrixPath({ error: "Choose a qualification record." }));
  if (!(file instanceof File) || file.size === 0) {
    redirect(matrixPath({ error: "Choose a PDF or image to upload." }));
  }
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect(matrixPath({ error: "Sign in again to continue." }));
  const outbound = new FormData();
  outbound.set("file", file, "evidence");
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/training/qualifications/${qualificationId}/evidence`,
      {
        method: "POST",
        headers: { authorization: `Bearer ${sealed}` },
        body: outbound,
        cache: "no-store",
      },
    );
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { message?: unknown };
      const message =
        typeof payload.message === "string" ? payload.message : "The evidence could not be saved.";
      redirect(matrixPath({ error: message }));
    }
  } catch {
    redirect(matrixPath({ error: "The service could not be reached." }));
  }
  redirect(matrixPath({ flash: "evidence" }));
}

export async function updateTimescaleAction(formData: FormData) {
  const saved = await apiJson("/training/timescales", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type: String(formData.get("type") ?? ""),
      withinMonths: Number(formData.get("withinMonths") ?? ""),
    }),
  });
  if (!saved.ok) redirect(matrixPath({ error: saved.error }));
  redirect(matrixPath({ flash: "timescale" }));
}

async function apiJson(
  path: string,
  init: RequestInit,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) return { ok: false, error: "Sign in again to continue." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}${path}`, {
      ...init,
      headers: {
        ...Object.fromEntries(new Headers(init.headers)),
        authorization: `Bearer ${sealed}`,
      },
      cache: "no-store",
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { message?: unknown };
      const message = Array.isArray(payload.message)
        ? String(payload.message[0] ?? "That could not be saved.")
        : typeof payload.message === "string"
          ? payload.message
          : "That could not be saved.";
      return { ok: false, error: message };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "The service could not be reached." };
  }
}

function matrixPath(query: { error?: string; flash?: string }): string {
  const params = new URLSearchParams();
  if (query.error) params.set("error", query.error);
  if (query.flash) params.set("flash", query.flash);
  const text = params.toString();
  return text ? `/learning/matrix?${text}` : "/learning/matrix";
}
