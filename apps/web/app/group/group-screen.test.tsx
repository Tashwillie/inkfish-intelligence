import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GroupScreen } from "./group-screen";

describe("group overview", () => {
  it("shows live compliance counts per home", () => {
    const html = renderToStaticMarkup(
      <GroupScreen
        summary="You oversee every home in this organisation."
        loadError={null}
        homes={[
          {
            id: "00000000-0000-4000-8000-000000000701",
            name: "Example House",
            children: 2,
            onShift: 1,
            red: 1,
            amber: 2,
            green: 4,
            openActions: 3,
          },
        ]}
      />,
    );
    expect(html).toContain("Example House");
    expect(html).toContain("1 red");
    expect(html).toContain("2 amber");
    expect(html).toContain("4 green");
    expect(html).not.toContain("Compass House");
    expect(html).not.toContain("93%");
  });
});
