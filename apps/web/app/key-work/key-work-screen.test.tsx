import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KeyWorkScreen } from "./key-work-screen";

describe("key work screen", () => {
  it("shows sessions and voice quotes without design-sample names", () => {
    const html = renderToStaticMarkup(
      <KeyWorkScreen
        summary="Planned contact and key work."
        tab="all"
        loadError={null}
        flash={null}
        figures={{ open: 1, thisMonth: 2, keyWork: 1, familyTime: 1, voice: 1 }}
        records={[
          {
            id: "00000000-0000-4000-8000-000000000756",
            ref: "KEY-0756",
            preferredName: "Jamie",
            homeName: "Example House",
            type: "key_work",
            status: "submitted",
            occurredAt: "2026-11-23T17:00:00.000Z",
            summary: "Talked about family.",
            detail: "Views and wishes",
            childWords: "I want to see my brother more.",
          },
        ]}
        voices={[
          {
            id: "00000000-0000-4000-8000-000000000756",
            preferredName: "Jamie",
            type: "key_work",
            words: "I want to see my brother more.",
            occurredAt: "2026-11-23T17:00:00.000Z",
          },
        ]}
      />,
    );
    expect(html).toContain("Family time &amp; key work");
    expect(html).toContain("Record key work");
    expect(html).toContain("Voice of the child");
    expect(html).toContain("I want to see my brother more.");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("Child B");
  });
});
