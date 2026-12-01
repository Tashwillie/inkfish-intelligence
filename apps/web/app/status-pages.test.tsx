import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MaintenancePage from "./maintenance/page";
import NotFound from "./not-found";
import OfflinePage from "./offline/page";

describe("status pages", () => {
  it("explains not found, offline and maintenance without record text", () => {
    const html = [renderToStaticMarkup(<NotFound />), renderToStaticMarkup(<OfflinePage />), renderToStaticMarkup(<MaintenancePage />)].join("\n");
    expect(html).toContain("Page not found");
    expect(html).toContain("You are offline");
    expect(html).toContain("Down for maintenance");
    expect(html).not.toContain("Avery");
  });
});
