import { cookies } from "next/headers";
import { exchangeWorkOsCode, identityMode, sessionFromWorkOs } from "../../../lib/identity";
import { oauthStateCookieName, sealSession, sessionCookieName, sessionCookieOptions } from "../../../lib/session";
import { stubUser } from "../../../lib/stub-user";

export async function GET(request: Request) {
  const here = new URL(request.url);
  const back = (error: string) => Response.redirect(new URL(`/sign-in?error=${error}`, here), 303);
  if (identityMode() !== "workos") return back("unavailable");

  const code = here.searchParams.get("code");
  const state = here.searchParams.get("state");
  const store = await cookies();
  const expected = store.get(oauthStateCookieName)?.value;
  store.delete(oauthStateCookieName);
  if (!code || !state || !expected || state !== expected) return back("state");

  let body: unknown;
  try {
    body = await exchangeWorkOsCode(code);
  } catch {
    return back("failed");
  }
  const result = sessionFromWorkOs(body);
  if (result !== "ready") return back(result);

  store.set(
    sessionCookieName,
    sealSession({
      userId: stubUser.userId,
      tenantId: stubUser.tenantId,
      role: stubUser.role,
      homeIds: stubUser.homeIds,
      authorityId: stubUser.authorityId,
      name: stubUser.name,
      email: stubUser.email,
      mfa: true,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
    }),
    sessionCookieOptions(true),
  );
  return Response.redirect(new URL("/", here), 303);
}
