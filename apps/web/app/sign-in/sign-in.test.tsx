import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sessionFromWorkOs, stubMfaAccepted, workOsAuthorizeUrl, workOsMfaCompleted } from "../../lib/identity";
import { openSession, sealSession, type SessionPayload } from "../../lib/session";
import { stubAccount, stubAdmin, stubUser } from "../../lib/stub-user";
import AccountAccessPage from "../account-access/page";
import VerifyPage from "./verify/page";

const payload: SessionPayload = {
  userId: stubUser.userId,
  tenantId: stubUser.tenantId,
  role: stubUser.role,
  homeIds: stubUser.homeIds,
  authorityId: null,
  name: stubUser.name,
  email: stubUser.email,
  mfa: true,
  exp: Math.floor(Date.now() / 1000) + 60,
};

describe("sign-in session", () => {
  it("round-trips a sealed session and rejects a tampered one", () => {
    const sealed = sealSession(payload);
    expect(openSession(sealed)?.email).toBe(stubUser.email);
    const [body, mac] = sealed.split(".");
    expect(openSession(`${body}.${mac?.slice(0, -1)}x`)).toBeNull();
  });

  it("rejects an expired session", () => {
    expect(openSession(sealSession({ ...payload, exp: Math.floor(Date.now() / 1000) - 10 }))).toBeNull();
  });

  it("keeps a separate local account for the tenant admin", () => {
    expect(stubAccount(stubAdmin.email).role).toBe("tenant_admin");
    expect(stubAccount("alex.morgan@example.test").role).toBe("registered_manager");
    expect(stubAccount("  Jordan.Hale@example.test ").role).toBe("tenant_admin");
    expect(stubAdmin.tenantId).toBe(stubUser.tenantId);
  });

  it("accepts only the local six-digit code", () => {
    expect(stubMfaAccepted("000000")).toBe(true);
    expect(stubMfaAccepted("123456")).toBe(false);
  });

  it("builds a WorkOS handoff without a password", () => {
    const url = new URL(
      workOsAuthorizeUrl({
        clientId: "client_example",
        redirectUri: "http://localhost:3000/auth/callback",
        provider: "authkit",
        state: "state-1",
        loginHint: stubUser.email,
      }),
    );
    expect(url.origin).toBe("https://api.workos.com");
    expect(url.searchParams.get("client_id")).toBe("client_example");
    expect(url.searchParams.get("login_hint")).toBe(stubUser.email);
    expect(url.searchParams.has("password")).toBe(false);
  });

  it("requires two-step verification before a WorkOS session", () => {
    expect(workOsMfaCompleted({ user: { email: stubUser.email } })).toBe(false);
    expect(sessionFromWorkOs({ user: { email: stubUser.email }, authentication_method: "Password" })).toBe("mfa");
    expect(
      sessionFromWorkOs({
        user: { email: stubUser.email },
        authentication_factors: [{ type: "totp" }],
      }),
    ).toBe("ready");
    expect(
      sessionFromWorkOs({
        user: { email: "someone@example.test" },
        authentication_factors: [{ type: "totp" }],
      }),
    ).toBe("unknown");
  });
});

describe("sign-in pages", () => {
  it("does not collect a password", () => {
    const verify = renderToStaticMarkup(<VerifyPage />);
    expect(verify).toContain("Enter your 6-digit code");
    expect(verify).toContain("Trust this device for 12 hours");
    expect(verify.toLowerCase()).not.toContain("type=\"password\"");
  });

  it("uses the synthetic invitation", () => {
    const access = renderToStaticMarkup(<AccountAccessPage />);
    expect(access).toContain("Getting in,");
    expect(access).toContain("Reset your password");
    expect(access).toContain("Set up two-step verification");
    expect(access).toContain(`Join ${stubUser.home}`);
    expect(access).toContain(stubUser.name);
    expect(access).not.toContain("Compass House");
    expect(access).not.toContain("type=\"password\"");
  });
});
