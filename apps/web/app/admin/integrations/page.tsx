import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { IntegrationsScreen, type ClientRow, type HookRow } from "./integrations-screen";

export const metadata = { title: "Integrations · Inkfish Intelligence" };

export default async function IntegrationsPage() {
  const gate = await guardPage("integrations");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const [clients, hooks, mcpClients] = await Promise.all([
    loadJson<{ clients?: ClientRow[] }>(sealed, "/api-clients"),
    loadJson<{ subscriptions?: HookRow[] }>(sealed, "/webhooks"),
    loadJson<{ clients?: string[] }>(sealed, "/mcp/allow"),
  ]);
  return (
    <AppShell
      crumbs={["Admin", "Integrations"]}
      context="Integrations"
      activeLabel="Integrations"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Integrations",
      }}
    >
      <IntegrationsScreen
        summary={gate.copy.summary}
        clients={clients?.clients ?? []}
        hooks={hooks?.subscriptions ?? []}
        mcpClients={mcpClients?.clients ?? []}
      />
    </AppShell>
  );
}

async function loadJson<T>(sealed: string | undefined, path: string): Promise<T | null> {
  if (!sealed) return null;
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}${path}`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
