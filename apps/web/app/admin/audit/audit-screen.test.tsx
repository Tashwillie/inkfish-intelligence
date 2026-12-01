import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuditScreen } from "./audit-screen";

describe("audit screen", () => {
  it("lists identifiers and links to the export", () => {
    const html = renderToStaticMarkup(
      <AuditScreen
        summary="Who read or wrote what, by identifier."
        events={[
          {
            id: "1",
            at: "2026-12-01T00:00:00.000Z",
            actorType: "user",
            action: "read",
            objectType: "care_record",
            objectId: "00000000-0000-4000-8000-0000000001c1",
          },
        ]}
      />,
    );
    expect(html).toContain("care_record");
    expect(html).toContain("/admin/audit/export");
    expect(html).not.toContain("Avery");
  });
});
