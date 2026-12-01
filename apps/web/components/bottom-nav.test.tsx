import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/shift",
}));

import { BottomNav } from "./bottom-nav";

describe("bottom nav", () => {
  it("shows the phone shift tabs", () => {
    const html = renderToStaticMarkup(<BottomNav />);
    expect(html).toContain("Shift");
    expect(html).toContain("Logs");
    expect(html).toContain("Young people");
    expect(html).toContain("Tasks");
    expect(html).toContain('aria-label="Primary"');
  });
});
