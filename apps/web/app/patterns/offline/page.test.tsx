import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import OfflineSyncPage from "./page";

describe("offline sync pattern page", () => {
  it("shows sync states, conflict choice and the 12-hour rule", () => {
    const html = renderToStaticMarkup(<OfflineSyncPage />);
    expect(html).toContain("Offline and sync");
    expect(html).toContain("Offline · 3 drafts saved on this tablet");
    expect(html).toContain("Keep mine");
    expect(html).toContain("Keep theirs");
    expect(html).toContain("12 hours");
    expect(html).not.toContain("Child B");
    expect(html).not.toContain("Compass House");
  });
});
