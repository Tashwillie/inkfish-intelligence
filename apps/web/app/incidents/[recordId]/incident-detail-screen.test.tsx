import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IncidentDetailScreen } from "./incident-detail-screen";

describe("incident detail screen", () => {
  it("shows the notification trail and Reg 40 panel", () => {
    const html = renderToStaticMarkup(
      <IncidentDetailScreen
        summary="What happened, the notification trail and manager review."
        canReview
        flash={null}
        error={null}
        incident={{
          id: "00000000-0000-4000-8000-000000000732",
          ref: "INC-0732",
          preferredName: "Jamie",
          homeName: "Example House",
          type: "incident",
          status: "submitted",
          occurredAt: "2026-11-18T07:10:00.000Z",
          severity: "high",
          reg40: "sent",
          body: {
            what_happened: "Jamie left by the front door and returned unharmed.",
          },
          notifications: [
            {
              id: "n1",
              recipient: "ofsted",
              method: "portal",
              sentAt: "2026-11-18T09:20:00.000Z",
              acknowledgedAt: "2026-11-18T11:32:00.000Z",
              notes: "Reg 40 notification",
            },
          ],
        }}
      />,
    );
    expect(html).toContain("INC-0732");
    expect(html).toContain("Ofsted (Reg 40)");
    expect(html).toContain("Add to trail");
    expect(html).toContain("Complete review");
    expect(html).toContain("Download PDF");
    expect(html).toContain("/exports/records/00000000-0000-4000-8000-000000000732/pdf");
    expect(html).not.toContain("Compass House");
  });
});
