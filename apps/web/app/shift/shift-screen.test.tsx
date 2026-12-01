import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShiftScreen } from "./shift-screen";

describe("shift screen", () => {
  it("shows live shift figures without design-sample names or fake training metrics", () => {
    const html = renderToStaticMarkup(
      <ShiftScreen
        summary="You record care for your home."
        name="Robin Shaw"
        loadError={null}
        board={{
          greeting: "Good afternoon",
          homeName: "Example House",
          roleLabel: "Shift lead",
          figures: { openTasks: 2, logsWritten: 1, logsExpected: 2, medsDue: 0, awaitingSignOff: 1 },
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
              homeName: "Example House",
              whereLabel: "In the home",
              alerts: null,
              quickHref: "/logs/new",
              quickLabel: "New log",
            },
          ],
          focus: [{ title: "Start handover", detail: "Close the shift", href: "/handover/new" }],
        }}
      />,
    );
    expect(html).toContain("Good afternoon, Robin");
    expect(html).toContain("Start handover");
    expect(html).toContain("Hold to dictate a log");
    expect(html).toContain("Example House");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Child A");
    expect(html).not.toContain("96%");
  });
});

