import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { PortalScreen, type PortalChildItem } from "./portal-screen";

export const metadata = { title: "Commissioner overview · Inkfish Intelligence" };

export default async function PortalPage() {
  const gate = await guardPage("portal");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const children = await loadChildren(store.get(sessionCookieName)?.value);
  return (
    <AppShell
      crumbs={["Portal", "Overview"]}
      context="Commissioner overview"
      activeLabel="Overview"
      navMode="commissioner"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Authority",
      }}
    >
      <PortalScreen summary={gate.copy.summary} children={children} />
    </AppShell>
  );
}

async function loadChildren(sealed: string | undefined): Promise<PortalChildItem[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/portal/overview`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { children?: PortalChildItem[] };
    return Array.isArray(body.children) ? body.children : [];
  } catch {
    return [];
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
