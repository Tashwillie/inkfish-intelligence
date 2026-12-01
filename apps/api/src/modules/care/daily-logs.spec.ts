import { describe, expect, it } from "vitest";
import { AccessDeniedError } from "../tenancy/public";
import { listDailyLogs, qualityStandardOptions } from "./daily-logs";
import type { RequestContext, RequestDb } from "../tenancy/public";

describe("daily logs", () => {
  it("refuses a tenant admin before reading", async () => {
    const admin: RequestContext = {
      tenantId: "00000000-0000-4000-8000-000000000202",
      userId: "00000000-0000-4000-8000-000000000211",
      role: "tenant_admin",
      homeIds: [],
      authorityId: null,
    };
    const db = { $queryRaw: () => Promise.reject(new Error("read")) } as unknown as RequestDb;
    await expect(listDailyLogs(db, admin)).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it("exposes QS1 to QS9 for tagging", () => {
    const codes = qualityStandardOptions().map((item) => item.code);
    expect(codes).toEqual(["QS1", "QS2", "QS3", "QS4", "QS5", "QS6", "QS7", "QS8", "QS9"]);
  });
});
