import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HandoverScreen } from "./handover-screen";

describe("handover screen", () => {
  it("lists handovers without design-sample names", () => {
    const html = renderToStaticMarkup(
      <HandoverScreen
        summary="Close the shift with checks."
        loadError={null}
        flash={null}
        figures={{ open: 1, signedToday: 0 }}
        records={[
          {
            id: "00000000-0000-4000-8000-000000000762",
            ref: "HO-0762",
            preferredName: "Jamie",
            homeName: "Example House",
            status: "submitted",
            occurredAt: "2026-11-23T21:45:00.000Z",
            summary: "Quiet evening.",
            fromShift: "Late",
            toShift: "Night",
          },
        ]}
      />,
    );
    expect(html).toContain("Shift handover");
    expect(html).toContain("HO-0762");
    expect(html).toContain("Awaiting sign-off");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Amara");
  });
});
