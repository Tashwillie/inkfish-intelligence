import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActionsScreen } from "./actions-screen";

describe("actions screen", () => {
  it("splits open and closed actions and shows the rule", () => {
    const html = renderToStaticMarkup(
      <ActionsScreen
        summary="Opened when a check is red or amber."
        loadError={null}
        items={[
          {
            id: "action-1",
            status: "open",
            dueOn: "2026-12-08",
            source: "rule_result",
            ruleCode: "QS9-PLAN-REVIEW",
            regulationReference: "CHR-2015-14",
            explanation: "No plan review date is on file.",
          },
          {
            id: "action-2",
            status: "closed",
            dueOn: "2026-12-08",
            source: "rule_result",
            ruleCode: "QS1-DAILY-LOG",
            regulationReference: "CHR-2015-6",
            explanation: "A signed daily log is on file for this day.",
          },
        ]}
      />,
    );
    expect(html).toContain("Actions");
    expect(html).toContain("QS9-PLAN-REVIEW");
    expect(html).toContain("QS1-DAILY-LOG");
    expect(html).toContain("Open");
    expect(html).toContain("Closed");
  });
});
