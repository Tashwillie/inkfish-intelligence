// DECISION-3. The custom sign-in page is the entry point. Passwords and two-step
// verification are collected by WorkOS, not by this app.
// DECISION-19. WorkOS is not called unless its keys are set. Where it holds
// identity data is still unconfirmed, so production must not set those keys
// until that is recorded.

import { stubUser } from "./stub-user";

export type IdentityMode = "workos" | "stub" | "unavailable";

export function identityMode(): IdentityMode {
  if (process.env.WORKOS_CLIENT_ID && process.env.WORKOS_API_KEY) return "workos";
  if (process.env.NODE_ENV === "production") return "unavailable";
  return "stub";
}

export function stubMfaAccepted(code: string): boolean {
  return identityMode() === "stub" && code === "000000";
}

export function workOsAuthorizeUrl(input: {
  clientId: string;
  redirectUri: string;
  provider: "MicrosoftOAuth" | "GoogleOAuth" | "authkit";
  state: string;
  loginHint?: string;
}): string {
  const url = new URL("https://api.workos.com/user_management/authorize");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("provider", input.provider);
  url.searchParams.set("state", input.state);
  if (input.loginHint) url.searchParams.set("login_hint", input.loginHint);
  return url.toString();
}

export function workOsMfaCompleted(body: unknown): boolean {
  if (typeof body !== "object" || body === null) return false;
  const record = body as Record<string, unknown>;
  if (typeof record.authentication_method === "string" && /mfa|totp|otp/i.test(record.authentication_method)) {
    return true;
  }
  const factors = record.authentication_factors ?? record.factors;
  if (Array.isArray(factors) && factors.some(factorIsMfa)) return true;
  if (typeof record.access_token === "string" && accessTokenUsesMfa(record.access_token)) return true;
  return false;
}

export function workOsEmail(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("user" in body)) return null;
  const user = body.user;
  if (typeof user !== "object" || user === null || !("email" in user)) return null;
  return typeof user.email === "string" ? user.email : null;
}

export function canOpenLocalSession(email: string): boolean {
  return email.toLowerCase() === stubUser.email;
}

export async function exchangeWorkOsCode(code: string): Promise<unknown> {
  const response = await fetch("https://api.workos.com/user_management/authenticate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.WORKOS_CLIENT_ID,
      client_secret: process.env.WORKOS_API_KEY,
      grant_type: "authorization_code",
      code,
    }),
  });
  if (!response.ok) throw new Error("Sign-in was not completed.");
  return response.json() as Promise<unknown>;
}

export function sessionFromWorkOs(body: unknown): "mfa" | "unknown" | "ready" {
  if (!workOsMfaCompleted(body)) return "mfa";
  const email = workOsEmail(body);
  if (!email || !canOpenLocalSession(email)) return "unknown";
  return "ready";
}

function factorIsMfa(factor: unknown): boolean {
  if (typeof factor !== "object" || factor === null || !("type" in factor)) return false;
  return typeof factor.type === "string" && /mfa|totp|otp/i.test(factor.type);
}

function accessTokenUsesMfa(token: string): boolean {
  const [, payload] = token.split(".");
  if (!payload) return false;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null || !("amr" in parsed) || !Array.isArray(parsed.amr)) {
      return false;
    }
    return parsed.amr.some((method) => typeof method === "string" && /mfa|totp|otp/i.test(method));
  } catch {
    return false;
  }
}
