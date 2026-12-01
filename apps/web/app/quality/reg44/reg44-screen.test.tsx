import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Reg44Screen } from "./reg44-screen";

describe("Reg 44 screen", () => {
  it("records visits without a visitor sign-in", () => {
    const html = renderToStaticMarkup(
      <Reg44Screen
        summary="Monthly visits, their reports, and your responses."
        homes={[{ id: "home-1", name: "Example House" }]}
        loadError={null}
        formError={null}
        logVisitAction={() => undefined}
        addRecommendationAction={() => undefined}
        visits={[
          {
            id: "visit-1",
            visitedOn: "2026-11-12",
            visitorName: "Pat Ellis",
            visitType: "unannounced",
            childrenSpokenTo: 1,
            childrenLivingThere: 1,
            reportReceivedOn: "2026-11-18",
            sentToOfstedOn: null,
            recommendations: [
              {
                id: "rec-1",
                body: "Record a fire drill",
                standardCode: "QS7",
                dueOn: "2026-12-01",
                status: "open",
                actionId: "action-1",
              },
            ],
          },
        ]}
      />,
    );
    expect(html).toContain("Reg 44 visits");
    expect(html).toContain("does not sign in");
    expect(html).toContain("Pat Ellis");
    expect(html).toContain("Record a fire drill");
    expect(html).not.toContain("Invite visitor");
    expect(html).not.toContain("J. Abara");
  });
});