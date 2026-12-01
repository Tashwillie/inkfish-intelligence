import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IncidentsScreen } from "./incidents-screen";

describe("incidents screen", () => {
  it("shows the register, tabs and Reg 40 column without design-sample names", () => {
    const html = renderToStaticMarkup(
      <IncidentsScreen
        summary="Incidents in homes you can see."
        tab="all"
        loadError={null}
        flash={null}
        figures={{
          open: 1,
          openHigh: 1,
          thisMonth: 2,
          physicalInterventions: 1,
          missingEpisodes: 0,
          reg40Sent: 1,
        }}
        incidents={[
          {
            id: "00000000-0000-4000-8000-000000000732",
            ref: "INC-0732",
            preferredName: "Jamie",
            homeName: "Example House",
            type: "incident",
            status: "submitted",
            occurredAt: "2026-11-18T07:10:00.000Z",
            severity: "high",
            reg40: "sent",
            review: "in_review",
            summary: "Left by the front door.",
          },
        ]}
      />,
    );
    expect(html).toContain("Incidents");
    expect(html).toContain("Incident register");
    expect(html).toContain("INC-0732");
    expect(html).toContain("Reg 40");
    expect(html).toContain("Physical interventions");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Child A");
  });
});
