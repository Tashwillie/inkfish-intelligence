import { describe, expect, it } from "vitest";
import { AccessDeniedError } from "../tenancy/public";
import { getCarePlans, reviewState } from "./plans";
import type { RequestContext, RequestDb } from "../tenancy/public";

describe("plans access and review state", () => {
  it("refuses a tenant admin before reading", async () => {
    const admin: RequestContext = {
      tenantId: "00000000-0000-4000-8000-000000000202",
      userId: "00000000-0000-4000-8000-000000000211",
      role: "tenant_admin",
      homeIds: [],
      authorityId: null,
    };
    const db = { $queryRaw: () => Promise.reject(new Error("read")) } as unknown as RequestDb;
    await expect(getCarePlans(db, admin, "00000000-0000-4000-8000-000000000720")).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });

  it("classifies review due dates", () => {
    const today = new Date(Date.UTC(2026, 10, 18));
    expect(reviewState("2026-12-20", today)).toBe("in_date");
    expect(reviewState("2026-11-25", today)).toBe("due_soon");
    expect(reviewState("2026-11-01", today)).toBe("overdue");
    expect(reviewState(null, today)).toBe("none");
  });
});
