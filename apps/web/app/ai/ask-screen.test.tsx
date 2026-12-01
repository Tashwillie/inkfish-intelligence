import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AskScreen } from "./ask-screen";

describe("ask screen", () => {
  it("asks for a question and does not show a claim before an answer", () => {
    const html = renderToStaticMarkup(
      <AskScreen summary="Answers use signed records you can see. Each sentence cites those records, or it claims nothing." />,
    );
    expect(html).toContain("Ask Inkfish AI");
    expect(html).toContain("Ask about signed records you can see");
    expect(html).toContain("it claims nothing");
    expect(html).not.toContain("[rec:");
    expect(html).not.toContain("Avery");
  });
});
