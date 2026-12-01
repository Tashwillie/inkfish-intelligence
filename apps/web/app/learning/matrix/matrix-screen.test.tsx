import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MatrixScreen } from "./matrix-screen";

describe("training matrix screen", () => {
  it("shows live certificate status and the unverified qualification timescales", () => {
    const html = renderToStaticMarkup(
      <MatrixScreen
        summary="Mandatory training by role."
        homes={[{ id: "00000000-0000-4000-8000-000000000701", name: "Example House" }]}
        homeId={null}
        loadError={null}
        formError={null}
        recordQualificationAction={() => undefined}
        uploadEvidenceAction={() => undefined}
        updateTimescaleAction={() => undefined}
        matrix={{
          figures: { inDatePercent: 50, expiringWithin30: 1, overdue: 1, coursesAssigned: 1 },
          columns: [{ courseId: "course-1", title: "Safeguarding", category: "safeguarding" }],
          rows: [
            {
              staffId: "staff-1",
              name: "Alex Morgan",
              roleLabel: "Residential support worker",
              cells: [{ courseId: "course-1", status: "expiring", label: "10d", tone: "amber" }],
            },
          ],
          byCourse: [
            {
              courseId: "course-1",
              title: "Safeguarding",
              requiredFor: "residential support worker",
              inDatePercent: 0,
            },
          ],
          expiring: [{ staffName: "Alex Morgan", item: "Safeguarding", label: "10d", dueOn: null }],
          qualifications: [
            {
              id: "qual-1",
              staffId: "staff-1",
              staffName: "Alex Morgan",
              type: "L3",
              status: "required",
              dueBy: "2027-01-15",
              achievedAt: null,
              hasEvidence: false,
              label: "Required",
              tone: "amber",
            },
          ],
          timescales: [
            {
              type: "L3",
              withinMonths: 24,
              regulationCode: "CHR-2015-32",
              title: "Level 3 Diploma for Residential Childcare",
              verified: false,
            },
            {
              type: "L5",
              withinMonths: 36,
              regulationCode: "CHR-2015-28",
              title: "Level 5 Diploma for residential managers",
              verified: false,
            },
          ],
          staffOptions: [{ id: "staff-1", name: "Alex Morgan" }],
        }}
      />,
    );

    expect(html).toContain("Training matrix");
    expect(html).toContain("Alex Morgan");
    expect(html).toContain("10d");
    expect(html).toContain("not yet verified");
    expect(html).toContain("within 24 months");
    expect(html).toContain("within 36 months");
    expect(html).not.toContain("Sarah Mensah");
    expect(html).not.toContain("93%");
  });

  it("shows an error when the matrix cannot be loaded", () => {
    const html = renderToStaticMarkup(
      <MatrixScreen
        summary="Mandatory training by role."
        matrix={null}
        homes={[]}
        homeId={null}
        loadError="The training matrix could not be loaded."
        formError={null}
        recordQualificationAction={() => undefined}
        uploadEvidenceAction={() => undefined}
        updateTimescaleAction={() => undefined}
      />,
    );
    expect(html).toContain("The training matrix could not be loaded.");
    expect(html).toContain("No training to show");
  });
});
