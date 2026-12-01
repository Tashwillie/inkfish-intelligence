import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CoursesScreen } from "./courses-screen";

const noop = async () => undefined;

describe("courses screen", () => {
  it("lists catalogue and upload without AI drafting or sample home names", () => {
    const html = renderToStaticMarkup(
      <CoursesScreen
        summary="Build the catalogue: upload SCORM packages and set who must complete them."
        courses={[
          {
            id: "00000000-0000-4000-8000-000000000901",
            title: "Ligature awareness",
            category: "safeguarding",
            mandatoryForRoles: ["residential_support_worker"],
            refresherMonths: 12,
            provider: "Example Academy",
            status: "active",
            createdAt: "2026-11-20T10:00:00.000Z",
            packages: [
              {
                id: "00000000-0000-4000-8000-000000000902",
                scormVersion: "2004",
                validatedAt: "2026-11-20T10:05:00.000Z",
                moduleCount: 5,
                tracksScore: true,
                tracksCompletion: true,
                title: "Ligature awareness",
              },
            ],
          },
        ]}
        figures={{ total: 1, live: 1, draft: 0, withPackage: 1 }}
        assignments={[
          {
            id: "00000000-0000-4000-8000-000000000903",
            courseId: "00000000-0000-4000-8000-000000000901",
            courseTitle: "Ligature awareness",
            assigneeType: "role",
            assigneeUserId: null,
            assigneeUserName: null,
            assigneeRole: "residential_support_worker",
            assigneeHomeId: null,
            assigneeHomeName: null,
            dueAt: "2026-12-01T00:00:00.000Z",
            reason: "Mandatory set",
            createdAt: "2026-11-20T10:00:00.000Z",
          },
        ]}
        assignmentFigures={{ total: 1, withDue: 1, overdue: 0, role: 1, home: 0, person: 0 }}
        staffOptions={[{ userId: "00000000-0000-4000-8000-000000000904", name: "Wes Worker" }]}
        homeOptions={[{ id: "00000000-0000-4000-8000-000000000905", name: "North House" }]}
        flash={null}
        error={null}
        uploadReport={null}
        createCourseAction={noop}
        uploadPackageAction={noop}
        createLaunchUrlAction={noop}
        createAssignmentAction={noop}
        runRemindersAction={noop}
      />,
    );
    expect(html).toContain("Courses &amp; SCORM");
    expect(html).toContain("Ligature awareness");
    expect(html).toContain("SCORM 2004");
    expect(html).toContain("Validate and store");
    expect(html).toContain("Launch test");
    expect(html).toContain("Assign course");
    expect(html).toContain("residential support worker");
    expect(html).toContain("Run due reminders now");
    expect(html).not.toContain("Compass");
    expect(html).not.toContain("Inkfish AI");
    expect(html).not.toContain("Make a course with");
  });
});
