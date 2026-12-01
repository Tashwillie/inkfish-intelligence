import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SupervisionScreen } from "./supervision-screen";

const noop = async () => undefined;

describe("supervision screen", () => {
  it("shows the schedule and encrypted-notes copy without design-sample names or AI themes", () => {
    const html = renderToStaticMarkup(
      <SupervisionScreen
        summary="Monthly in the first six months, then every six weeks."
        figures={{ inDate: 1, overdue: 0, dueIn14Days: 1, staffCovered: 1 }}
        schedule={[
          {
            staffId: "00000000-0000-4000-8000-000000000768",
            staffName: "Pat Ellison",
            supervisorName: "Jordan Hale",
            latestId: "00000000-0000-4000-8000-00000000076d",
            lastHeldAt: "2026-11-19T15:00:00.000Z",
            nextDue: "2026-12-10",
            bookedLabel: "10 Dec 2026",
            status: "in_date",
            statusLabel: "In date",
          },
        ]}
        records={[
          {
            id: "00000000-0000-4000-8000-00000000076d",
            staffName: "Pat Ellison",
            supervisorName: "Jordan Hale",
            heldAt: "2026-11-19T15:00:00.000Z",
            nextDue: "2026-12-10",
            hasNotes: true,
          },
        ]}
        staffOptions={[{ id: "00000000-0000-4000-8000-000000000768", name: "Pat Ellison" }]}
        supervisorOptions={[{ id: "00000000-0000-4000-8000-000000000767", name: "Jordan Hale" }]}
        selected={{
          id: "00000000-0000-4000-8000-00000000076d",
          staffName: "Pat Ellison",
          supervisorName: "Jordan Hale",
          heldAt: "2026-11-19T15:00:00.000Z",
          nextDue: "2026-12-10",
          notes: {
            wellbeing: "Settling into the rota.",
            practice: "Key work notes are clear.",
            safeguarding: "No new concerns.",
            learning: "Level 3 unit due.",
            actions: "Book next supervision.",
          },
        }}
        flash={null}
        error={null}
        loadError={null}
        bookAction={noop}
        notesAction={noop}
      />,
    );
    expect(html).toContain("Supervision");
    expect(html).toContain("Pat Ellison");
    expect(html).toContain("Notes are encrypted at rest");
    expect(html).toContain("Wellbeing and workload");
    expect(html).toContain("Book supervision");
    expect(html).not.toContain("Compass");
    expect(html).not.toContain("Inkfish AI");
    expect(html).not.toContain("Themes across the team");
  });
});
