import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HealthEducationScreen } from "./health-education-screen";

describe("health education screen", () => {
  it("lists notes without design-sample names or fake percentages", () => {
    const html = renderToStaticMarkup(
      <HealthEducationScreen
        summary="Appointments and education notes."
        tab="all"
        loadError={null}
        flash={null}
        figures={{ open: 0, thisMonth: 2, health: 1, education: 1 }}
        records={[
          {
            id: "00000000-0000-4000-8000-000000000752",
            ref: "HEA-0752",
            preferredName: "Avery",
            homeName: "Example House",
            type: "health",
            status: "signed",
            occurredAt: "2026-11-20T16:15:00.000Z",
            summary: "Optician appointment.",
            detail: "Optician",
          },
        ]}
      />,
    );
    expect(html).toContain("Health &amp; education");
    expect(html).toContain("Add appointment");
    expect(html).toContain("HEA-0752");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Child A");
    expect(html).not.toContain("93%");
  });
});
