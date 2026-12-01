"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../../lib/session";

export async function createCourseAction(formData: FormData) {
  const body = {
    title: String(formData.get("title") ?? ""),
    category: String(formData.get("category") ?? ""),
    refresherMonths: formData.get("refresherMonths")
      ? Number(formData.get("refresherMonths"))
      : null,
    provider: String(formData.get("provider") ?? ""),
    status: String(formData.get("status") ?? "active"),
    mandatoryForRoles: String(formData.get("mandatoryForRoles") ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean),
  };
  const created = await apiJson("/courses", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!created.ok) redirect(coursesPath({ error: created.error }));
  redirect(coursesPath({ flash: "created" }));
}

export async function uploadPackageAction(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const file = formData.get("file");
  if (!courseId) redirect(coursesPath({ error: "Choose a course for the package." }));
  if (!(file instanceof File) || file.size === 0) {
    redirect(coursesPath({ error: "Choose a SCORM zip to upload." }));
  }

  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect(coursesPath({ error: "Sign in again to continue." }));

  const outbound = new FormData();
  outbound.set("file", file, file.name);

  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/courses/${courseId}/packages`,
      {
        method: "POST",
        headers: { authorization: `Bearer ${sealed}` },
        body: outbound,
        cache: "no-store",
      },
    );
    const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const message =
        typeof payload.message === "string"
          ? payload.message
          : Array.isArray(payload.message)
            ? String(payload.message[0] ?? "Upload failed.")
            : "Upload failed.";
      redirect(coursesPath({ error: message }));
    }
    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    redirect(coursesPath({ flash: "uploaded", report: encoded }));
  } catch {
    redirect(coursesPath({ error: "The service could not be reached." }));
  }
}

export async function createLaunchUrlAction(formData: FormData) {
  const packageId = String(formData.get("packageId") ?? "");
  if (!packageId) redirect(coursesPath({ error: "Choose a package to launch." }));
  const launch = await apiJson(`/courses/packages/${packageId}/launch-url`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  if (!launch.ok) redirect(coursesPath({ error: launch.error }));
  const url = typeof launch.data.url === "string" ? launch.data.url : "";
  if (!url) redirect(coursesPath({ error: "A launch URL could not be created." }));
  redirect(url);
}

export async function createAssignmentAction(formData: FormData) {
  const assigneeType = String(formData.get("assigneeType") ?? "");
  const body: Record<string, string | null> = {
    courseId: String(formData.get("courseId") ?? ""),
    assigneeType,
    reason: String(formData.get("reason") ?? "") || null,
    dueAt: String(formData.get("dueAt") ?? "") || null,
  };
  if (assigneeType === "user") body.assigneeUserId = String(formData.get("assigneeUserId") ?? "");
  if (assigneeType === "role") body.assigneeRole = String(formData.get("assigneeRole") ?? "");
  if (assigneeType === "home") body.assigneeHomeId = String(formData.get("assigneeHomeId") ?? "");

  const created = await apiJson("/learning/assignments", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!created.ok) redirect(coursesPath({ error: created.error }));
  redirect(coursesPath({ flash: "assigned" }));
}

export async function runRemindersAction() {
  const result = await apiJson("/learning/reminders/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  if (!result.ok) redirect(coursesPath({ error: result.error }));
  redirect(coursesPath({ flash: "reminders" }));
}

function coursesPath(extras: { flash?: string; error?: string; report?: string }): string {
  const query = new URLSearchParams();
  if (extras.flash) query.set("flash", extras.flash);
  if (extras.error) query.set("error", extras.error);
  if (extras.report) query.set("report", extras.report);
  const text = query.toString();
  return text ? `/learning/courses?${text}` : "/learning/courses";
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
