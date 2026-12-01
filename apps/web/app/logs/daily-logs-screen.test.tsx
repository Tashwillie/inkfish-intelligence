import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DailyLogsScreen } from "./daily-logs-screen";

describe("daily logs screen", () => {
  it("lists a log with Quality Standard tags and no design sample names", () => {
    const html = renderToStaticMarkup(
      <DailyLogsScreen
        summary="Every entry is tagged to a Quality Standard."
        status="all"
        homeId={null}
        mine={false}
        date=""
        canSign={true}
        loadError={null}
        flash={null}
        homes={[{ id: "00000000-0000-4000-8000-000000000203", name: "Example House" }]}
        day={[]}
        logs={[
          {
            id: "00000000-0000-4000-8000-000000000724",
            childId: "00000000-0000-4000-8000-000000000720",
            preferredName: "Avery",
            homeName: "Example House",
            status: "signed",
            occurredAt: "2026-02-18T18:30:00.000Z",
            standards: ["QS1"],
            summary: "Walked to the park after tea.",
          },
        ]}
      />,
    );
    expect(html).toContain("Avery");
    expect(html).toContain("QS1");
    expect(html).toContain("Walked to the park after tea.");
    expect(html).toContain("New log");
    expect(html).not.toContain("Child A");
    expect(html).not.toContain("Compass House");
  });
});
