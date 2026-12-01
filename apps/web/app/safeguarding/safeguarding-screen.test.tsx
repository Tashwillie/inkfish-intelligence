import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SafeguardingScreen } from "./safeguarding-screen";

describe("safeguarding screen", () => {
  it("lists concerns and named people without design-sample names or fake training metrics", () => {
    const html = renderToStaticMarkup(
      <SafeguardingScreen
        summary="Concerns and complaints. Restricted area."
        tab="all"
        loadError={null}
        flash={null}
        figures={{ openConcerns: 1, openComplaints: 1, allegations: 0, flagsWaiting: 2 }}
        people={[
          {
            id: "00000000-0000-4000-8000-000000000201",
            name: "Alex Manager",
            role: "registered_manager",
          },
        ]}
        records={[
          {
            id: "00000000-0000-4000-8000-00000000075c",
            ref: "SG-075C",
            preferredName: "Jamie",
            homeName: "Example House",
            type: "safeguarding_concern",
            status: "submitted",
            occurredAt: "2026-11-21T14:30:00.000Z",
            summary: "Online contact from an unknown account.",
            category: "online",
            about: "Jamie · online contact",
            stage: null,
            progress: "open",
            referredTo: "Social worker",
            flagCount: 2,
          },
          {
            id: "00000000-0000-4000-8000-000000000760",
            ref: "CP-0760",
            preferredName: "Avery",
            homeName: "Example House",
            type: "complaint",
            status: "submitted",
            occurredAt: "2026-11-22T10:00:00.000Z",
            summary: "Asked for a later wifi cut-off.",
            category: null,
            about: "Avery",
            stage: "investigating",
            progress: null,
            referredTo: null,
            flagCount: 0,
          },
        ]}
      />,
    );
    expect(html).toContain("Safeguarding &amp; complaints");
    expect(html).toContain("Record concern");
    expect(html).toContain("Named people");
    expect(html).toContain("Alex Manager");
    expect(html).toContain("SG-075C");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Child A");
    expect(html).not.toContain("Child B");
    expect(html).not.toContain("100%");
    expect(html).not.toContain("LADO, Dudley");
  });
});
