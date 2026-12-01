import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { landingFor } from "@inkfish/shared";
import { AccessDenied, WorkSurface } from "../components/work-surface";
import { stubUser } from "../lib/stub-user";

describe("role landing", () => {
  it("sends the local registered manager to their house", () => {
    expect(
      landingFor({
        role: stubUser.role,
        homeIds: stubUser.homeIds,
        authorityId: stubUser.authorityId,
      }).path,
    ).toBe(`/homes/${stubUser.homeIds[0]}`);
  });

  it("shows the house dashboard without a password field", () => {
    const html = renderToStaticMarkup(
      <WorkSurface
        title="House dashboard"
        summary="You manage this home."
        roleLabel="Registered manager"
        name={stubUser.name}
      />,
    );
    expect(html).toContain("House dashboard");
    expect(html).toContain("You manage this home.");
    expect(html).toContain("Alex Morgan");
    expect(html).not.toContain("password");
    expect(html).not.toContain(stubUser.homeIds[0]);
  });

  it("sends a refused role back to their own landing", () => {
    const html = renderToStaticMarkup(<AccessDenied href="/shift" />);
    expect(html).toContain("open this page");
    expect(html).toContain('href="/shift"');
    expect(html).not.toContain("Compass House");
  });
});
