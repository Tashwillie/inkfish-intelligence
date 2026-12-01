import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { allowMcpAction, createClientAction, createWebhookAction } from "./actions";

export type ClientRow = { id: string; name: string; clientKey: string; scopes: string[]; revoked: boolean };
export type HookRow = { id: string; url: string; events: string[]; active: boolean };

export function IntegrationsScreen({
  summary,
  clients,
  hooks,
  mcpClients,
}: {
  summary: string;
  clients: readonly ClientRow[];
  hooks: readonly HookRow[];
  mcpClients: readonly string[];
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Admin" title="Integrations" description={summary} />
      <Card title="API clients">
        {clients.length === 0 ? <p className="m-0">No API clients yet. The secret is shown once when you create one.</p> : null}
        <ul className="m-0 list-none p-0">
          {clients.map((client) => (
            <li key={client.id} className="border-t border-[var(--hairline)] py-2">
              {client.name} · {client.clientKey} · {client.scopes.join(", ")}
              {client.revoked ? " · Revoked" : ""}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Webhooks">
        {hooks.length === 0 ? <p className="m-0">No webhooks yet. Payloads carry ids only.</p> : null}
        <ul className="m-0 list-none p-0">
          {hooks.map((hook) => (
            <li key={hook.id} className="border-t border-[var(--hairline)] py-2">
              {hook.url} · {hook.events.join(", ")}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="MCP allow-list">
        {mcpClients.length === 0 ? <p className="m-0">MCP is off. Add a client key to allow it.</p> : null}
        <ul className="m-0 list-none p-0">
          {mcpClients.map((client) => (
            <li key={client} className="border-t border-[var(--hairline)] py-2">
              {client}
            </li>
          ))}
        </ul>
        <form action={allowMcpAction} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 font-semibold" htmlFor="mcp-key">
            Client key
            <input id="mcp-key" name="clientKey" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
          </label>
          <Button type="submit" size="small">Allow</Button>
        </form>
      </Card>
      <Card title="Add a client">
        <form action={createClientAction} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 font-semibold" htmlFor="client-name">
            Name
            <input id="client-name" name="name" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
          </label>
          <label className="flex flex-col gap-1 font-semibold" htmlFor="client-scopes">
            Scopes
            <input id="client-scopes" name="scopes" defaultValue="homes:read" className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
          </label>
          <Button type="submit" variant="primary">Create client</Button>
        </form>
      </Card>
      <Card title="Add a webhook">
        <form action={createWebhookAction} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 font-semibold" htmlFor="hook-url">
            HTTPS URL
            <input id="hook-url" name="url" type="url" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
          </label>
          <label className="flex flex-col gap-1 font-semibold" htmlFor="hook-events">
            Events
            <input id="hook-events" name="events" defaultValue="evidence_pack.approved" className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
          </label>
          <label className="flex flex-col gap-1 font-semibold" htmlFor="hook-key">
            Signing key
            <input id="hook-key" name="signingKey" required minLength={16} className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
          </label>
          <Button type="submit" variant="primary">Add webhook</Button>
        </form>
      </Card>
    </main>
  );
}
