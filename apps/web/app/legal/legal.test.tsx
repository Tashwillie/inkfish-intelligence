import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DemoPage from "../demo/page";
import LegalPage from "./page";

describe("demo and legal", () => {
  it("marks the legal hub as an unreviewed draft and does not claim the form was sent", async () => {
    const legal = renderToStaticMarkup(<LegalPage />);
    const demo = renderToStaticMarkup(await DemoPage({ searchParams: Promise.resolve({}) }));
    expect(legal).toContain("has not had legal review");
    expect(legal).toContain("not the signed policy");
    expect(demo).toContain("Book a demo");
    expect(demo).not.toContain("We have passed your details on");
    expect(legal).not.toContain("Compass");
  });
});
