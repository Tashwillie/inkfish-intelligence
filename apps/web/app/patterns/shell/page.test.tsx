import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AiDock } from "../../../components/ai-dock";
import { SideNav } from "../../../components/side-nav";

describe("app shell", () => {
  it("lists the provider, platform and commissioner sections", () => {
    const provider = renderToStaticMarkup(<SideNav mode="provider" />);
    const platform = renderToStaticMarkup(<SideNav mode="platform" />);
    const commissioner = renderToStaticMarkup(<SideNav mode="commissioner" />);

    expect(provider).toContain("Daily logs");
    expect(provider).toContain("UK data · AI drafts, people decide");
    expect(platform).toContain("Tenants");
    expect(commissioner).toContain("Children placed");
    expect(provider).not.toContain("Compass House");
  });

  it("starts closed and can render the open panel", () => {
    const closed = renderToStaticMarkup(<AiDock context="States" />);
    const open = renderToStaticMarkup(<AiDock context="States" defaultOpen fixed={false} />);

    expect(closed).toContain("Ask Inkfish AI");
    expect(closed).not.toContain("Use draft");
    expect(open).toContain("Sees only what you can see");
    expect(open).toContain("Context: States");
    expect(open).toContain("What needs my attention today?");
    expect(open).toContain("Ask a question about this page.");
    expect(open).not.toContain("Use draft");
    expect(open).toContain("Every answer cites its records.");
  });
});
