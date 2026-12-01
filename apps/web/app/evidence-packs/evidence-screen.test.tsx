import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EvidencePacksScreen } from "./evidence-screen";

describe("evidence packs screen", () => {
  it("shows a draft and does not share it before approval", () => {
    const html = renderToStaticMarkup(
      <EvidencePacksScreen
        summary="Build a pack from signed records, approve it, then share it with the placing authority."
        people={[{ id: "00000000-0000-4000-8000-000000000d95", preferredName: "Rowan", homeName: "Example House" }]}
        packs={[
          {
            id: "00000000-0000-4000-8000-000000000e81",
            childId: "00000000-0000-4000-8000-000000000d95",
            periodStart: "2026-06-01",
            periodEnd: "2026-11-30",
            status: "draft",
            recordIds: ["00000000-0000-4000-8000-000000000d97"],
            sharedWithAuthorityId: null,
          },
        ]}
        loadError={null}
      />,
    );
    expect(html).toContain("Rowan");
    expect(html).toContain("Draft");
    expect(html).toContain("Approve");
    expect(html).not.toContain("Placing authority id");
    expect(html).not.toContain("Compass House");
  });
});
