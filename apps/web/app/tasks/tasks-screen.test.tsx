import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TasksScreen } from "./tasks-screen";

describe("tasks screen", () => {
  it("lists tasks and alerts without design-sample names", () => {
    const html = renderToStaticMarkup(
      <TasksScreen
        summary="Work assigned to you."
        tab="mine"
        loadError={null}
        flash={null}
        error={null}
        figures={{ open: 1, overdue: 1, high: 1, alerts: 1 }}
        tasks={[
          {
            id: "00000000-0000-4000-8000-000000000764",
            title: "Return-home interview",
            source: "workflow",
            preferredName: "Jamie",
            priority: "high",
            status: "open",
            dueAt: "2026-11-23T12:00:00.000Z",
          },
        ]}
        alerts={[
          {
            id: "alert-1",
            title: "Safeguarding flag waiting",
            detail: "Named-person flag",
            tone: "high",
            at: "2026-11-21T14:35:00.000Z",
            href: "/safeguarding/00000000-0000-4000-8000-00000000075c",
          },
        ]}
      />,
    );
    expect(html).toContain("Tasks &amp; alerts");
    expect(html).toContain("Return-home interview");
    expect(html).toContain("Safeguarding flag waiting");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Child A");
  });
});
