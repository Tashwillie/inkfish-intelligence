import { describe, expect, it } from "vitest";
import { AccessDeniedError, assertAccess } from "./public";

const homeId = "00000000-0000-4000-8000-000000000301";
const otherHomeId = "00000000-0000-4000-8000-000000000302";
const authorityId = "00000000-0000-4000-8000-000000000311";

describe("API access guard", () => {
  it("allows care in a support worker's own home", () => {
    expect(() =>
      assertAccess(
        { role: "residential_support_worker", homeIds: [homeId], authorityId: null },
        { kind: "care", homeId },
      ),
    ).not.toThrow();
  });

  it("denies another home without repeating the identifier", () => {
    expect(() =>
      assertAccess(
        { role: "residential_support_worker", homeIds: [homeId], authorityId: null },
        { kind: "care", homeId: otherHomeId },
      ),
    ).toThrow(AccessDeniedError);

    try {
      assertAccess(
        { role: "residential_support_worker", homeIds: [homeId], authorityId: null },
        { kind: "care", homeId: otherHomeId },
      );
    } catch (error) {
      expect(error).toBeInstanceOf(AccessDeniedError);
      expect((error as Error).message).toBe("Access denied.");
      expect((error as Error).message).not.toContain(otherHomeId);
    }
  });

  it("denies a tenant admin the children's records", () => {
    expect(() =>
      assertAccess(
        { role: "tenant_admin", homeIds: [], authorityId: null },
        { kind: "care", homeId },
      ),
    ).toThrow(AccessDeniedError);
  });

  it("denies a commissioner an evidence pack for another authority", () => {
    expect(() =>
      assertAccess(
        { role: "commissioner", homeIds: [], authorityId },
        { kind: "evidence", homeId, authorityId: "00000000-0000-4000-8000-000000000312", approved: true },
      ),
    ).toThrow(AccessDeniedError);
  });
});
