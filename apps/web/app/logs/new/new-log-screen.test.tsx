import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NewLogScreen } from "./new-log-screen";

describe("new log screen", () => {
  it("requires Quality Standard tagging before submit", () => {
    const html = renderToStaticMarkup(
      <NewLogScreen
        summary="Write the entry, tag at least one Quality Standard, then send for sign-off."
        defaultOccurredAt="2026-11-18T21:00"
        error={null}
        people={[
          {
            id: "00000000-0000-4000-8000-000000000720",
            preferredName: "Avery",
            homeName: "Example House",
          },
        ]}
        standards={[
          { code: "QS1", title: "Quality and purpose of care" },
          { code: "QS2", title: "Children's views, wishes and feelings" },
        ]}
      />,
    );
    expect(html).toContain("Quality Standards");
    expect(html).toContain("Tag at least one Quality Standard");
    expect(html).toContain("QS1");
    expect(html).toContain("Sign and submit");
    expect(html).toContain("Save draft");
    expect(html).toContain("Hold to dictate");
    expect(html).toContain("log-what-happened");
    expect(html).not.toContain("Child B");
  });
});

