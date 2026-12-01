import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { ActionsScreen, type ActionItem } from "./actions-screen";

export const metadata = { title: "Actions · Inkfish Intelligence" };

export default async function ActionsPage() {
  const gate = await guardPage("actions");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const loaded = await loadActions(store.get(sessionCookieName)?.value);
  return (
    <AppShell
      crumbs={["Quality", "Actions"]}
      context="Quality"
      activeLabel="Actions"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Quality",
      }}
    >
      <ActionsScreen summary={gate.copy.summary} items={loaded.ok ? loaded.items : []} loadError={loaded.ok ? null : loaded.error} />
    </AppShell>
  );
}

async function loadActions(
  sealed: string | undefined,
): Promise<{ ok: true; items: ActionItem[] } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Actions could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/compliance/actions`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "Actions could not be loaded." };
    const body = (await response.json()) as { items?: ActionItem[] };
    return { ok: true, items: Array.isArray(body.items) ? body.items : [] };
  } catch {
    return { ok: false, error: "Actions could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
