import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StaffProfileScreen } from "./staff-profile-screen";

describe("staff profile screen", () => {
  it("shows DBS, qualifications and supervision without certificate numbers or training %", () => {
    const html = renderToStaticMarkup(
      <StaffProfileScreen
        summary="DBS, qualifications, start and leave dates, and supervision due dates."
        profile={{
          id: "00000000-0000-4000-8000-000000000768",
          name: "Pat Ellison",
          email: "pat.ellison@example.test",
          roleLabel: "Residential support worker",
          homeNames: ["Example House"],
          startDate: "2025-01-06",
          leaveDate: null,
          status: "in_post",
          dbsIssueDate: "2025-06-01",
          dbsUpdateService: false,
          dbsLabel: "Checked",
          qualifications: [
            {
              id: "00000000-0000-4000-8000-00000000076b",
              type: "L3",
              status: "in_progress",
              dueBy: "2026-12-15",
              achievedAt: null,
            },
          ],
          supervisions: [
            {
              id: "00000000-0000-4000-8000-00000000076d",
              supervisorName: "Sam Rivera",
              heldAt: "2026-11-19T15:00:00.000Z",
              nextDue: "2026-12-10",
            },
          ],
        }}
        loadError={null}
      />,
    );
    expect(html).toContain("Pat Ellison");
    expect(html).toContain("Checked");
    expect(html).toContain("L3");
    expect(html).toContain("Sam Rivera");
    expect(html).toContain("Certificate numbers are not stored");
    expect(html).not.toContain("Compass");
    expect(html).not.toContain("100%");
    expect(html).not.toContain("certificate number");
  });
});
