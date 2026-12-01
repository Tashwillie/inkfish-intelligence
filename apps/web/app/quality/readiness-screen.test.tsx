import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReadinessScreen, StandardDetailScreen } from "./readiness-screen";

describe("readiness screens", () => {
  it("shows the worst status for a standard and links to the detail", () => {
    const html = renderToStaticMarkup(
      <ReadinessScreen
        summary="Each status shows the rule."
        loadError={null}
        standards={[
          { code: "QS1", title: "Quality and purpose of care", status: "red", red: 1, amber: 0, green: 1 },
        ]}
      />,
    );
    expect(html).toContain("Ofsted readiness");
    expect(html).toContain("QS1");
    expect(html).toContain("Red");
    expect(html).toContain("/quality/standards/QS1");
  });

  it("shows the rule, regulation and source records on the detail", () => {
    const html = renderToStaticMarkup(
      <StandardDetailScreen
        code="QS1"
        title="Quality and purpose of care"
        loadError={null}
        results={[
          {
            ruleCode: "QS1-DAILY-LOG",
            standardCode: "QS1",
            description: "Each child has a signed daily log every day.",
            regulationReference: "CHR-2015-6",
            regulationVerified: true,
            scopeType: "child",
            scopeId: "child-1",
            status: "red",
            explanation: "No signed daily log is on file for this day.",
            evidenceRecordIds: [],
          },
        ]}
      />,
    );
    expect(html).toContain("QS1-DAILY-LOG");
    expect(html).toContain("CHR-2015-6");
    expect(html).toContain("No signed daily log");
    expect(html).toContain("None");
  });
});