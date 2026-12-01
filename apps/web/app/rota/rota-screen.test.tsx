import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RotaScreen } from "./rota-screen";

const noop = async () => undefined;

describe("rota screen", () => {
  it("lists week shifts and leave without inventing ratios, agency or AI fixes", () => {
    const html = renderToStaticMarkup(
      <RotaScreen
        summary="Shifts for the week, leave requests, and CSV import from your rota tool."
        weekStart="2026-11-23"
        weekEnd="2026-11-29"
        homeId={null}
        days={["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"]}
        figures={{ shiftsThisWeek: 2, hoursThisWeek: 15.5, leaveOpen: 1, leaveInWeek: 1 }}
        shifts={[
          {
            id: "00000000-0000-4000-8000-00000000076e",
            homeName: "Example House",
            staffName: "Pat Ellison",
            startsAt: "2026-11-23T07:00:00.000Z",
            endsAt: "2026-11-23T14:30:00.000Z",
            source: "manual",
            dayKey: "2026-11-23",
            hours: 7.5,
          },
        ]}
        leave={[
          {
            id: "00000000-0000-4000-8000-000000000771",
            staffId: "00000000-0000-4000-8000-000000000768",
            staffName: "Pat Ellison",
            startsOn: "2026-11-28",
            endsOn: "2026-11-28",
            status: "submitted",
            reason: "Annual leave",
          },
        ]}
        staffOptions={[
          {
            id: "00000000-0000-4000-8000-000000000768",
            name: "Pat Ellison",
            email: "pat.ellison@example.test",
          },
        ]}
        homeOptions={[{ id: "00000000-0000-4000-8000-000000000203", name: "Example House" }]}
        importReport={null}
        flash={null}
        error={null}
        loadError={null}
        addShiftAction={noop}
        createLeaveAction={noop}
        decideLeaveAction={noop}
        importCsvAction={noop}
      />,
    );
    expect(html).toContain("Rota &amp; leave");
    expect(html).toContain("Pat Ellison");
    expect(html).toContain("Annual leave");
    expect(html).toContain("email,home,starts_at,ends_at");
    expect(html).not.toContain("Compass");
    expect(html).not.toContain("Inkfish AI");
    expect(html).not.toContain("Ratio rule");
    expect(html).not.toContain("Agency");
    expect(html).not.toContain("Offer shift");
  });
});
