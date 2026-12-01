import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MissingDetailScreen } from "./missing-detail-screen";

describe("missing detail screen", () => {
  it("shows protocol, police pack and live log", () => {
    const html = renderToStaticMarkup(
      <MissingDetailScreen
        summary="Step-by-step protocol with timers."
        canSign
        flash={null}
        error={null}
        episode={{
          id: "00000000-0000-4000-8000-000000000739",
          ref: "MIS-0739",
          preferredName: "Jamie",
          homeName: "Example House",
          status: "submitted",
          occurredAt: "2026-11-18T07:10:00.000Z",
          reportedAt: "2026-11-18T07:10:00.000Z",
          returnedAt: null,
          riskLevel: "high",
          open: true,
          elapsedMinutes: 12,
          protocol: [
            { id: "search", title: "Search the home, garden and street", timing: "Straight away", done: true },
            { id: "police", title: "Report to police", timing: "Within 15 minutes", done: false },
          ],
          liveLog: [{ at: "2026-11-18T07:10:00.000Z", text: "Episode started" }],
          policePack: {
            description: "Jamie, 14",
            lastSeenWearing: "Grey hoodie",
            likelyPlaces: "Park path",
            phone: "On him",
            riskFactors: "Previous episodes",
          },
          returnInterview: { dueAt: null, completedAt: null, by: null },
        }}
      />,
    );
    expect(html).toContain("live episode");
    expect(html).toContain("Protocol");
    expect(html).toContain("Share with police");
    expect(html).toContain("Return-home interview");
    expect(html).toContain("Child has returned");
    expect(html).toContain("Download PDF");
    expect(html).toContain("/exports/records/00000000-0000-4000-8000-000000000739/pdf");
    expect(html).not.toContain("Compass House");
  });
});
