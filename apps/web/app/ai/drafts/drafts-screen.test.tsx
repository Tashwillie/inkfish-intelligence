import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DraftsScreen } from "./drafts-screen";

describe("AI drafts inbox", () => {
  it("shows a draft with its sources and does not treat it as a signed record", () => {
    const html = renderToStaticMarkup(
      <DraftsScreen
        summary="Drafts wait here until a named person approves them."
        loadError={null}
        drafts={[
          {
            id: "draft-1",
            outputType: "note",
            promptVersion: "system-v1",
            modelId: "stub",
            outputText: "Home from school [rec:log-1].",
            citedRecordIds: ["log-1"],
            status: "draft",
          },
        ]}
      />,
    );
    expect(html).toContain("Home from school");
    expect(html).toContain("Draft");
    expect(html).toContain("log-1");
    expect(html).not.toContain("Signed");
  });
});
