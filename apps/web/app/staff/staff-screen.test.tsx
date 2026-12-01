import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StaffScreen } from "./staff-screen";

describe("staff screen", () => {
  it("lists staff from live figures without inventing training percentages", () => {
    const html = renderToStaticMarkup(
      <StaffScreen
        summary="People in your homes. Compliance is checked against workforce records."
        people={[
          {
            id: "00000000-0000-4000-8000-000000000766",
            name: "Alex Morgan",
            roleLabel: "Registered manager",
            homeNames: ["Example House"],
            startDate: "2023-03-01",
            leaveDate: null,
            status: "in_post",
            dbsLabel: "Update service",
            qualificationSummary: "L5",
            supervisionLabel: "Not booked",
          },
        ]}
        figures={{
          inPost: 1,
          leavers: 0,
          dbsInDate: 1,
          level3OrAbove: 1,
          supervisionInDate: 0,
        }}
        expiring={[
          {
            kind: "qualification",
            staffId: "00000000-0000-4000-8000-000000000768",
            staffName: "Pat Ellison",
            label: "L3 · in progress",
            dueOn: "2026-12-15",
            daysLeft: 22,
          },
        ]}
        homes={[{ id: "00000000-0000-4000-8000-000000000701", name: "Example House" }]}
        status="in_post"
        homeId={null}
        loadError={null}
      />,
    );
    expect(html).toContain("Staff");
    expect(html).toContain("Alex Morgan");
    expect(html).toContain("Update service");
    expect(html).toContain("L5");
    expect(html).toContain("L3 · in progress");
    expect(html).toContain("Apply filters");
    expect(html).not.toContain("Compass");
    expect(html).not.toContain("100%");
    expect(html).not.toContain("Mandatory training");
    expect(html).not.toContain("Fully compliant");
  });

  it("shows a load error without inventing an empty team message over it", () => {
    const html = renderToStaticMarkup(
      <StaffScreen
        summary="People in your homes."
        people={[]}
        figures={{ inPost: 0, leavers: 0, dbsInDate: 0, level3OrAbove: 0, supervisionInDate: 0 }}
        expiring={[]}
        homes={[]}
        status="in_post"
        homeId={null}
        loadError="The staff list could not be loaded."
      />,
    );
    expect(html).toContain("The staff list could not be loaded.");
  });
});
