import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SettingsScreen } from "./settings-screen";

describe("settings screen", () => {
  it("shows editable thresholds and overdue items from the API shape", () => {
    const html = renderToStaticMarkup(
      <SettingsScreen
        summary="Compliance thresholds."
        loadError={null}
        formError={null}
        saveThresholdAction={() => undefined}
        thresholds={[
          { code: "missing_episodes", label: "Missing episodes before a notification", valueInt: 3, unit: "count" },
        ]}
        overdue={[
          {
            kind: "supervision",
            label: "Supervision",
            dueOn: "2026-11-01",
            status: "overdue",
            regulationReference: "CHR-2015-13",
            sourceId: "sup-1",
          },
        ]}
      />,
    );
    expect(html).toContain("Settings");
    expect(html).toContain("Missing episodes before a notification");
    expect(html).toContain("Overdue");
    expect(html).toContain("CHR-2015-13");
    expect(html).toContain("not a verified legal limit");
    expect(html).not.toContain("Sarah Mensah");
  });
});
