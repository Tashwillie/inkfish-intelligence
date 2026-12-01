"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "../../lib/session";

export async function startAttemptAction(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  if (!courseId) redirect("/learning?error=" + encodeURIComponent("Choose a course to play."));

  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) redirect("/learning?error=" + encodeURIComponent("Sign in again to continue."));

  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/learning/attempts`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${sealed}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ courseId }),
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const message =
        typeof payload.message === "string"
          ? payload.message
          : Array.isArray(payload.message)
            ? String(payload.message[0] ?? "That course could not be started.")
            : "That course could not be started.";
      redirect(`/learning?error=${encodeURIComponent(message)}`);
    }
    const attemptId = typeof payload.id === "string" ? payload.id : "";
    if (!attemptId) redirect("/learning?error=" + encodeURIComponent("That course could not be started."));
    redirect(`/learning/play/${attemptId}`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/learning?error=" + encodeURIComponent("The service could not be reached."));
  }
}
