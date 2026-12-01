import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ImportScreen } from "./import-screen";

const noop = async () => undefined;

describe("data import screen", () => {
  it("shows upload, checks and previous imports without AI mapping or sample home names", () => {
    const html = renderToStaticMarkup(
      <ImportScreen
        summary="Bring records in from spreadsheets. Nothing goes live until you approve the checked batch."
        imports={[
          {
            id: "00000000-0000-4000-8000-000000000801",
            type: "staff",
            status: "confirmed",
            fileName: "staff_export.csv",
            report: {
              accepted: 2,
              rejected: 0,
              rows: [{ line: 2, ok: true, message: "Ready to import." }],
              summary: "2 accepted, 0 rejected.",
            },
            createdAt: "2026-11-20T10:00:00.000Z",
            confirmedAt: "2026-11-20T10:05:00.000Z",
          },
        ]}
        detail={{
          id: "00000000-0000-4000-8000-000000000802",
          type: "training",
          status: "validated",
          fileName: null,
          report: {
            accepted: 1,
            rejected: 0,
            rows: [{ line: 2, ok: true, message: "Ready to import." }],
            summary: "1 accepted, 0 rejected.",
          },
          createdAt: "2026-11-23T09:00:00.000Z",
          confirmedAt: null,
          stagedCount: 1,
          canConfirm: true,
          confirmBlockedReason: null,
        }}
        flash={null}
        error={null}
        createImportAction={noop}
        confirmImportAction={noop}
      />,
    );
    expect(html).toContain("Data import");
    expect(html).toContain("Check CSV");
    expect(html).toContain("Approve and import");
    expect(html).toContain("Previous imports");
    expect(html).toContain("Fixed CSV headers only");
    expect(html).toContain("email,first_name,last_name,role,home,start_date");
    expect(html).not.toContain("Compass");
    expect(html).not.toContain("Inkfish AI");
    expect(html).not.toContain("Map fields");
    expect(html).not.toContain("Accept high-confidence");
  });
});
