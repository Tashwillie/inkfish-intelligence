"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { sessionCookieName } from "../../../lib/session";

export type InviteState = { error: string } | { notice: string } | null;

const fallback = "The invitation could not be saved.";
const allowed = new Set([
  "Enter the person's name.",
  "Enter a work email.",
  "Choose a role.",
  "Choose a home.",
  "Choose an authority.",
  "That email is already in use.",
  "This organisation is not set up yet.",
  "Sign in to continue.",
]);

export async function inviteUser(_previous: InviteState, formData: FormData): Promise<InviteState> {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) return { error: "Sign in to continue." };

  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/users`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${sealed}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        name: String(formData.get("name") ?? ""),
        email: String(formData.get("email") ?? ""),
        role: String(formData.get("role") ?? ""),
        homeId: String(formData.get("homeId") ?? ""),
        authorityId: String(formData.get("authorityId") ?? ""),
      }),
    });
    if (response.ok) {
      revalidatePath("/admin/users");
      return {
        notice: "Invitation recorded. They set their password with the identity provider. No email has been sent.",
      };
    }
    const body: unknown = await response.json().catch(() => null);
    return { error: safeMessage(body) };
  } catch {
    return { error: fallback };
  }
}

function safeMessage(body: unknown): string {
  if (typeof body !== "object" || body === null) return fallback;
  const message = (body as { message?: unknown }).message;
  if (typeof message !== "string" || !allowed.has(message)) return fallback;
  return message;
}
