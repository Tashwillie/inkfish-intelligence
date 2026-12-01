import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RequestsScreen } from "./requests-screen";

describe("request thread", () => {
  it("shows the authority question and the home reply", () => {
    const html = renderToStaticMarkup(
      <RequestsScreen
        summary="Ask about a pack that has been shared with you."
        messages={[
          {
            id: "1",
            evidencePackId: "pack",
            kind: "request",
            message: "Please confirm this is the agreed set.",
            status: "answered",
          },
          {
            id: "2",
            evidencePackId: "pack",
            kind: "response",
            message: "The pack is the agreed set.",
            status: "answered",
          },
        ]}
        canReply={false}
        loadError={null}
      />,
    );
    expect(html).toContain("Please confirm this is the agreed set.");
    expect(html).toContain("The pack is the agreed set.");
    expect(html).toContain("Send request");
    expect(html).not.toContain("Send reply");
  });
});