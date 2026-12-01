import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PortalScreen } from "./portal-screen";

describe("commissioner overview", () => {
  it("lists a reference and the approved pack count", () => {
    const html = renderToStaticMarkup(
      <PortalScreen
        summary="Approved packs shared with your authority."
        children={[{ childId: "00000000-0000-4000-8000-000000000da5", reference: "YP-PORTAL", packs: [{ id: "pack" }] }]}
      />,
    );
    expect(html).toContain("YP-PORTAL");
    expect(html).toContain("1 approved packs");
    expect(html).toContain("/portal/children/00000000-0000-4000-8000-000000000da5");
    expect(html).not.toContain("Avery");
  });
});
