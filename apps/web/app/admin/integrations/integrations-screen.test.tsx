import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IntegrationsScreen } from "./integrations-screen";

describe("integrations screen", () => {
  it("shows an empty MCP allow-list and does not show a secret", () => {
    const html = renderToStaticMarkup(
      <IntegrationsScreen
        summary="API clients, webhooks and the MCP allow-list."
        clients={[{ id: "1", name: "Council export", clientKey: "ink_example", scopes: ["homes:read"], revoked: false }]}
        hooks={[]}
        mcpClients={[]}
      />,
    );
    expect(html).toContain("Council export");
    expect(html).toContain("MCP is off");
    expect(html).toContain("Payloads carry ids only");
    expect(html).not.toContain("secret");
  });
});
