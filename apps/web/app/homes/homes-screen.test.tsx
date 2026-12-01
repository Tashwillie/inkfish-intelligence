import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomesScreen } from "./homes-screen";

describe("homes screen", () => {
  it("lists a home from the organisation and leaves out sample scores", () => {
    const html = renderToStaticMarkup(
      <HomesScreen
        summary="You manage 1 home."
        loadError={null}
        homes={[
          {
            id: "00000000-0000-4000-8000-000000000602",
            name: "North House",
            ofstedUrn: null,
            capacity: 2,
            managerName: null,
            statementRecorded: false,
          },
        ]}
      />,
    );
    expect(html).toContain("North House");
    expect(html).toContain("Not recorded");
    expect(html).toContain("The most children this home can take.");
    expect(html).toContain("Open home");
    expect(html).not.toContain("Compass");
    expect(html).not.toContain("84%");
    expect(html).not.toContain("Reg 44");
  });

  it("shows a load error without an empty list", () => {
    const html = renderToStaticMarkup(
      <HomesScreen summary="You manage 1 home." homes={[]} loadError="The home list could not be loaded." />,
    );
    expect(html).toContain("The home list could not be loaded.");
    expect(html).not.toContain("No homes yet");
  });
});
