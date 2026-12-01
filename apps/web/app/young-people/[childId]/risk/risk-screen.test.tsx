import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RiskScreen } from "./risk-screen";

describe("risk screen", () => {
  it("shows the risk register and missing steps without design incident codes", () => {
    const html = renderToStaticMarkup(
      <RiskScreen
        summary="Versioned risk assessment with review dates and controls."
        loadError={null}
        view={{
          person: {
            id: "00000000-0000-4000-8000-000000000720",
            preferredName: "Avery",
            legalName: "Avery Cole",
            pseudonymousId: "YP-1001",
            homeName: "Example House",
            ageYears: 14,
            legalStatus: "Section 20",
            authorityName: "Meridian Council",
            placedAt: "2026-01-06T00:00:00.000Z",
            leftAt: null,
          },
          version: 2,
          reviewDue: "2026-03-04",
          reviewLabel: "Plan in date",
          reviewTone: "green",
          changeSummary: "Missing risk raised from medium to high after two recent episodes.",
          risks: [
            {
              title: "Going missing",
              likelihood: "high",
              impact: "high",
              rating: "high",
              controls: "Door alarm · 30-minute night checks",
              owner: "Registered manager",
              reviewCadence: "Weekly",
            },
          ],
          missingSteps: [{ step: "Search home and garden", timing: "Within 5 minutes" }],
          versions: [
            {
              id: "00000000-0000-4000-8000-000000000731",
              type: "risk",
              version: 2,
              reviewDue: "2026-03-04",
              createdAt: "2026-02-17T09:10:00.000Z",
              reviewLabel: "Plan in date",
              reviewTone: "green",
            },
          ],
        }}
      />,
    );
    expect(html).toContain("Risk assessment");
    expect(html).toContain("Going missing");
    expect(html).toContain("Search home and garden");
    expect(html).toContain("Missing risk raised");
    expect(html).not.toContain("INC-0142");
    expect(html).not.toContain("Child A");
  });
});
