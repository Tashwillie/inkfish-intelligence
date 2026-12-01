import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CarePlanScreen } from "./care-plan-screen";

describe("care plan screen", () => {
  it("shows versioned sections and placement notes without design sample names", () => {
    const html = renderToStaticMarkup(
      <CarePlanScreen
        summary="Versioned care and placement plans with review dates."
        sectionId="emotional"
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
          careVersion: 2,
          careReviewDue: "2026-03-18",
          careReviewLabel: "Plan in date",
          careReviewTone: "green",
          sections: [
            {
              id: "emotional",
              title: "Emotional and behavioural wellbeing",
              status: "review",
              note: "Updated after school routine",
              goingWell: "Uses the garden to regulate.",
              worries: "Leaves the home when overwhelmed after school.",
              actions: "Offer a decompression routine at 15:30.",
            },
          ],
          targets: [{ target: "Attend school every day", measure: "Attendance", status: "on_track" }],
          placementPurpose: "Stable home with clear routines.",
          placementMatching: "Quiet bedroom and garden space.",
          placementReview: "Placement review due with Meridian Council.",
          versions: [
            {
              id: "00000000-0000-4000-8000-000000000728",
              type: "care",
              version: 2,
              reviewDue: "2026-03-18",
              createdAt: "2026-02-04T10:00:00.000Z",
              reviewLabel: "Plan in date",
              reviewTone: "green",
            },
          ],
        }}
      />,
    );
    expect(html).toContain("Care and placement plan");
    expect(html).toContain("Emotional and behavioural wellbeing");
    expect(html).toContain("Uses the garden to regulate.");
    expect(html).toContain("Stable home with clear routines.");
    expect(html).toContain("Care v2");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Child A");
    expect(html).not.toContain("Sarah Mensah");
  });
});
