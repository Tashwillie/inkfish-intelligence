import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { YoungPeopleScreen } from "./young-people-screen";

describe("young people screen", () => {
  it("lists a young person without design sample names", () => {
    const html = renderToStaticMarkup(
      <YoungPeopleScreen
        summary="People currently or formerly living in homes you can see."
        status="current"
        homeId={null}
        homes={[{ id: "00000000-0000-4000-8000-000000000203", name: "Example House" }]}
        people={[
          {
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
        ]}
        loadError={null}
      />,
    );
    expect(html).toContain("Avery");
    expect(html).toContain("Example House");
    expect(html).toContain("YP-1001");
    expect(html).toContain("Open record");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Child A");
    expect(html).not.toContain("Sarah Mensah");
  });

  it("shows a load error without an empty state", () => {
    const html = renderToStaticMarkup(
      <YoungPeopleScreen
        summary="People currently or formerly living in homes you can see."
        status="current"
        homeId={null}
        homes={[]}
        people={[]}
        loadError="The young people list could not be loaded."
      />,
    );
    expect(html).toContain("The young people list could not be loaded.");
    expect(html).not.toContain("No young people yet");
  });
});
