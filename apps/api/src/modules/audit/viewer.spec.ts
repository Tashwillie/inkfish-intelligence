import { describe, expect, it } from "vitest";
import { auditCsv } from "./viewer";

describe("audit export", () => {
  it("exports identifiers and no free text", () => {
    const csv = auditCsv([
      {
        id: "1",
        at: "2026-12-01T00:00:00.000Z",
        actorType: "user",
        action: "read",
        objectType: "care_record",
        objectId: "00000000-0000-4000-8000-0000000001c1",
      },
    ]);
    expect(csv).toContain("care_record");
    expect(csv).not.toContain("name");
    expect(csv.split("\n")[0]).toBe("at,actor_type,action,object_type,object_id");
  });
});
