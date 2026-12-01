import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PublicFrame } from "./public-frame";

describe("public site", () => {
  it("links the public pages and does not name a home or a child", () => {
    const html = renderToStaticMarkup(
      <PublicFrame title="Care recorded once. Checked every night.">
        <p>Staff write what happened.</p>
      </PublicFrame>,
    );
    expect(html).toContain("/product");
    expect(html).toContain("/trust");
    expect(html).toContain("UK only");
    expect(html).not.toContain("Compass");
    expect(html).not.toContain("Avery");
  });
});
