import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Reg45Screen } from "./reg45-screen";

describe("Reg 45 screen", () => {
  it("shows sentence-level source ids", () => {
    const html = renderToStaticMarkup(
      <Reg45Screen
        summary="First draft."
        homeId="home-1"
        loadError={null}
        requestAction={() => undefined}
        drafts={[
          {
            id: "draft-1",
            outputType: "reg45",
            outputText: "QS1 is evidenced by signed records [rec:log-1]. QS2: Not recorded.",
            citedRecordIds: ["log-1"],
          },
        ]}
      />,
    );
    expect(html).toContain("[rec:log-1]");
    expect(html).toContain("Not recorded");
    expect(html).toContain("Sources: log-1");
  });
});