import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { AuditScreen, type AuditItem } from "./audit-screen";

export const metadata = { title: "Audit log · Inkfish Intelligence" };

export default async function AuditPage() {
  const gate = await guardPage("audit_log");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const events = await loadEvents(store.get(sessionCookieName)?.value);
  return (
    <AppShell
      crumbs={["Admin", "Audit log"]}
      context="Audit log"
      activeLabel="Audit log"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Audit",
      }}
    >
      <AuditScreen summary={gate.copy.summary} events={events} />
    </AppShell>
  );
}

async function loadEvents(sealed: string | undefined): Promise<AuditItem[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/audit`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { events?: AuditItem[] };
    return Array.isArray(body.events) ? body.events : [];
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
