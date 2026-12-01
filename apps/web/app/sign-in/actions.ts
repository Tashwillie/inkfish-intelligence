"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { stubMfaAccepted, identityMode, workOsAuthorizeUrl } from "../../lib/identity";
import {
  oauthStateCookieName,
  sealSession,
  sessionCookieName,
  sessionCookieOptions,
  stubAccountCookieName,
} from "../../lib/session";
import { stubAdmin, stubUser } from "../../lib/stub-user";

export type SignInState = { error: string } | null;

export async function startSignIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const mode = identityMode();
  if (mode === "unavailable") return { error: "Sign-in is not available." };
  const provider = String(formData.get("provider") ?? "authkit");
  const email = String(formData.get("email") ?? "").trim();
  if (provider === "email" && !email.includes("@")) return { error: "Enter your work email." };

  if (mode === "workos") {
    const clientId = process.env.WORKOS_CLIENT_ID;
    const redirectUri = process.env.WORKOS_REDIRECT_URI;
    if (!clientId || !redirectUri) return { error: "Sign-in is not available." };
    const state = randomBytes(24).toString("base64url");
    const store = await cookies();
    store.set(oauthStateCookieName, state, { ...sessionCookieOptions(false), maxAge: 60 * 10 });
    const providerName =
      provider === "microsoft" ? "MicrosoftOAuth" : provider === "google" ? "GoogleOAuth" : "authkit";
    redirect(
      workOsAuthorizeUrl({
        clientId,
        redirectUri,
        provider: providerName,
        state,
        ...(email.includes("@") ? { loginHint: email } : {}),
      }),
    );
  }

  const store = await cookies();
  if (email.trim().toLowerCase() === stubAdmin.email) {
    store.set(stubAccountCookieName, "admin", { ...sessionCookieOptions(false), maxAge: 60 * 10 });
  } else {
    store.delete(stubAccountCookieName);
  }
  redirect("/sign-in/verify");
}

export async function completeStubSignIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  if (identityMode() !== "stub") return { error: "Two-step verification is handled by the identity provider." };
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!stubMfaAccepted(code)) return { error: "That code is not valid." };
  const trustDevice = formData.get("trust") === "on";
  const store = await cookies();
  const account = store.get(stubAccountCookieName)?.value === "admin" ? stubAdmin : stubUser;
  store.delete(stubAccountCookieName);
  store.set(
    sessionCookieName,
    sealSession({
      userId: account.userId,
      tenantId: account.tenantId,
      role: account.role,
      homeIds: account.homeIds,
      authorityId: account.authorityId,
      name: account.name,
      email: account.email,
      mfa: true,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
    }),
    sessionCookieOptions(trustDevice),
  );
  redirect("/");
}
