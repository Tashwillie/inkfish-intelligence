import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MissingScreen } from "./missing-screen";

describe("missing screen", () => {
  it("lists open episodes without design-sample place names", () => {
    const html = renderToStaticMarkup(
      <MissingScreen
        summary="Live episodes follow the agreed protocol."
        tab="open"
        loadError={null}
        flash={null}
        episodes={[
          {
            id: "00000000-0000-4000-8000-000000000739",
            ref: "MIS-0739",
            preferredName: "Jamie",
            homeName: "Example House",
            status: "submitted",
            occurredAt: "2026-11-18T07:10:00.000Z",
            riskLevel: "high",
            open: true,
            elapsedMinutes: 12,
            summary: "Door alarm.",
          },
        ]}
      />,
    );
    expect(html).toContain("Missing from care");
    expect(html).toContain("MIS-0739");
    expect(html).toContain("Start missing episode");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Child A");
  });
});
