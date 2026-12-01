import { type MvpRole, openSession, sealSession, sessionSecret, type SessionPayload } from "@inkfish/shared";

export { openSession, sealSession, sessionSecret };
export type { SessionPayload };
export type SessionRole = MvpRole;

export const sessionCookieName = "inkfish.session";
export const oauthStateCookieName = "inkfish.oauth-state";
export const stubAccountCookieName = "inkfish.stub-account";

export function sessionCookieOptions(trustDevice: boolean) {
  const base = {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
  if (!trustDevice) return base;
  return { ...base, maxAge: 60 * 60 * 12 };
}
