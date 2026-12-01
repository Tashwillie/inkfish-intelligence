import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HouseDashboardScreen } from "./house-dashboard-screen";

describe("house dashboard screen", () => {
  it("shows live house figures without design-sample readiness scores", () => {
    const html = renderToStaticMarkup(
      <HouseDashboardScreen
        summary="You manage this home."
        loadError={null}
        board={{
          homeId: "00000000-0000-4000-8000-000000000203",
          homeName: "Example House",
          roleLabel: "Registered manager",
          figures: { onShift: 2, logsWritten: 1, logsExpected: 2, awaitingSignOff: 1, openTasks: 3 },
          timeline: [
            {
              id: "00000000-0000-4000-8000-000000000724",
              at: "2026-11-23T15:40:00.000Z",
              title: "daily log · Avery",
              detail: "Home from school.",
              status: "done",
              href: "/logs",
            },
          ],
          youngPeople: [
            {
              id: "00000000-0000-4000-8000-000000000720",
              preferredName: "Avery",
              whereLabel: "In the home",
              alerts: null,
              quickHref: "/logs/new",
              quickLabel: "New log",
            },
          ],
        }}
      />,
    );
    expect(html).toContain("Example House");
    expect(html).toContain("Logs today");
    expect(html).toContain("Dictate log");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Readiness");
    expect(html).not.toContain("84%");
    expect(html).not.toContain("Child A");
  });
});
