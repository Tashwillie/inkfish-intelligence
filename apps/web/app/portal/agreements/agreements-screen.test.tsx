import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AgreementsScreen } from "./agreements-screen";

describe("agreements screen", () => {
  it("tells a commissioner when access is closed and hides the signature form", () => {
    const html = renderToStaticMarkup(
      <AgreementsScreen
        summary="Children's records stay closed until a signed data sharing agreement is on file."
        agreements={[
          {
            id: "00000000-0000-4000-8000-00000000010c",
            authorityId: "00000000-0000-4000-8000-000000000109",
            signedAt: null,
            expiresAt: null,
            reference: null,
            access: "closed",
          },
        ]}
        canRecord={false}
        loadError={null}
      />,
    );
    expect(html).toContain("Access is closed");
    expect(html).not.toContain("Record a signature");
    expect(html).not.toContain("Compass");
  });
});
