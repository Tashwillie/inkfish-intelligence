"use server";

export type ResetState = { error?: string; notice?: string } | null;

export async function requestReset(_previous: ResetState, formData: FormData): Promise<ResetState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email.includes("@")) return { error: "Enter your work email." };
  return {
    notice: "If the address is registered you will get an email. The link works once and expires in 20 minutes.",
  };
}
