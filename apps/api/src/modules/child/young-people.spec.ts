import { describe, expect, it } from "vitest";
import { AccessDeniedError } from "../tenancy/public";
import { listYoungPeople, recordTypeLabel } from "./young-people";
import type { RequestContext, RequestDb } from "../tenancy/public";

describe("young people access", () => {
  it("refuses a tenant admin before reading", async () => {
    const admin: RequestContext = {
      tenantId: "00000000-0000-4000-8000-000000000202",
      userId: "00000000-0000-4000-8000-000000000211",
      role: "tenant_admin",
      homeIds: [],
      authorityId: null,
    };
    const db = { $queryRaw: () => Promise.reject(new Error("read")) } as unknown as RequestDb;
    await expect(listYoungPeople(db, admin)).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it("labels record types in plain language", () => {
    expect(recordTypeLabel("voice_of_child")).toBe("voice of child");
  });
});
