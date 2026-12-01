import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { YoungPersonScreen } from "./young-person-screen";

describe("young person screen", () => {
  it("shows key information and chronology from signed records", () => {
    const html = renderToStaticMarkup(
      <YoungPersonScreen
        summary="Placement details and a chronology built from signed records."
        type=""
        from=""
        to=""
        loadError={null}
        person={{
          id: "00000000-0000-4000-8000-000000000720",
          preferredName: "Avery",
          legalName: "Avery Cole",
          pseudonymousId: "YP-1001",
          homeName: "Example House",
          ageYears: 14,
          legalStatus: "Section 20",
          authorityName: "Meridian Council",
          placedAt: "2026-01-06T00:00:00.000Z",
          leftAt: null,
        }}
        chronology={[
          {
            id: "00000000-0000-4000-8000-000000000724",
            type: "daily_log",
            occurredAt: "2026-02-18T18:30:00.000Z",
            summary: "Walked to the park after tea.",
            standards: ["QS1"],
          },
        ]}
      />,
    );
    expect(html).toContain("Avery");
    expect(html).toContain("Key information");
    expect(html).toContain("Chronology");
    expect(html).toContain("Walked to the park after tea.");
    expect(html).toContain("QS1");
    expect(html).not.toContain("INC-0142");
    expect(html).not.toContain("Child A");
  });
});
