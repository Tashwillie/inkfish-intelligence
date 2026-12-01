import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MedicationScreen } from "./medication-screen";

describe("medication screen", () => {
  it("shows MAR figures, dual-signature form and chart without design-sample names", () => {
    const html = renderToStaticMarkup(
      <MedicationScreen
        summary="Electronic MAR. Two signatures for every administration."
        tab="today"
        loadError={null}
        flash={null}
        error={null}
        defaultOccurredAt="2026-11-23T18:00"
        defaultOutcome="given"
        defaultChildId="00000000-0000-4000-8000-000000000720"
        figures={{ dueNow: 1, givenToday: 1, prnUsed7Days: 1, errors90Days: 1 }}
        due={[
          {
            id: "00000000-0000-4000-8000-00000000074c",
            childId: "00000000-0000-4000-8000-000000000720",
            preferredName: "Avery",
            homeName: "Example House",
            status: "submitted",
            occurredAt: "2026-11-20T18:00:00.000Z",
            medicationName: "Medicine A",
            dose: "As labelled",
            outcome: "given",
            givenBy: "Pat Ellison",
            secondChecker: "Robin Shaw",
            isPrn: false,
            scheduledAt: "2026-11-20T18:00:00.000Z",
            summary: "Medicine A · given",
          },
        ]}
        today={[
          {
            id: "00000000-0000-4000-8000-000000000750",
            childId: "00000000-0000-4000-8000-000000000721",
            preferredName: "Jamie",
            homeName: "Example House",
            status: "signed",
            occurredAt: "2026-11-23T08:10:00.000Z",
            medicationName: "Medicine A",
            dose: "As labelled",
            outcome: "given",
            givenBy: "Pat Ellison",
            secondChecker: "Robin Shaw",
            isPrn: false,
            scheduledAt: "2026-11-23T08:00:00.000Z",
            summary: "Medicine A · given",
          },
        ]}
        mar={null}
        people={[
          {
            id: "00000000-0000-4000-8000-000000000720",
            preferredName: "Avery",
            homeName: "Example House",
          },
        ]}
      />,
    );
    expect(html).toContain("Medication");
    expect(html).toContain("Confirm with 2 signatures");
    expect(html).toContain("Second checker");
    expect(html).toContain("Due now");
    expect(html).toContain("PRN used (7 days)");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Child A");
  });
});
