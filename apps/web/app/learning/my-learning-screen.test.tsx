import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MyLearningScreen } from "./my-learning-screen";

const noop = async () => undefined;

describe("my learning screen", () => {
  it("shows progress, resume and start without sample home names", () => {
    const html = renderToStaticMarkup(
      <MyLearningScreen
        summary="Complete the courses assigned to your role. Progress saves when the course commits."
        items={[
          {
            courseId: "00000000-0000-4000-8000-000000000a01",
            title: "Fire safety",
            category: "fire_safety",
            packageId: "00000000-0000-4000-8000-000000000a02",
            scormVersion: "1.2",
            attemptId: "00000000-0000-4000-8000-000000000a03",
            assignmentId: "00000000-0000-4000-8000-000000000a06",
            dueAt: "2026-02-01T00:00:00.000Z",
            completionStatus: "incomplete",
            successStatus: "unknown",
            score: 40,
            bookmark: "page-2",
            progressPercent: 40,
            canPlay: true,
          },
          {
            courseId: "00000000-0000-4000-8000-000000000a04",
            title: "Data protection",
            category: "data_protection",
            packageId: "00000000-0000-4000-8000-000000000a05",
            scormVersion: "2004",
            attemptId: null,
            assignmentId: null,
            dueAt: null,
            completionStatus: null,
            successStatus: null,
            score: null,
            bookmark: null,
            progressPercent: null,
            canPlay: true,
          },
        ]}
        figures={{ inProgress: 1, completed: 0, available: 1 }}
        error={null}
        startAttemptAction={noop}
        showCatalogueLink={true}
      />,
    );
    expect(html).toContain("My learning");
    expect(html).toContain("Fire safety");
    expect(html).toContain("Continue");
    expect(html).toContain("Resume");
    expect(html).toContain("Data protection");
    expect(html).toContain("Courses catalogue");
    expect(html).toContain("Due soon");
    expect(html).toContain("Overdue");
    expect(html).toContain("1 Feb 2026");
    expect(html).not.toContain("Compass");
    expect(html).not.toContain("Inkfish AI");
  });
});
