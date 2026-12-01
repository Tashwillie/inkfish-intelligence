import { cookies } from "next/headers";
import { AppShell } from "../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { AccessDenied } from "../../components/work-surface";
import { HomesScreen, type HomeRow } from "./homes-screen";

export const metadata = { title: "Homes · Inkfish Intelligence" };

type HomesResponse = {
  tenantName: string | null;
  homes: HomeRow[];
};

export default async function HomesPage() {
  const gate = await guardPage("homes");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const store = await cookies();
  const loaded = await loadHomes(store.get(sessionCookieName)?.value);
  const scope = loaded.ok && loaded.data.tenantName ? loaded.data.tenantName : "Your organisation";

  return (
    <AppShell
      crumbs={["Overview", "Homes"]}
      context="Homes"
      activeLabel="Homes"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope,
      }}
    >
      <HomesScreen
        summary={gate.copy.summary}
        homes={loaded.ok ? loaded.data.homes : []}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadHomes(sealed: string | undefined): Promise<{ ok: true; data: HomesResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The home list could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/homes`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "The home list could not be loaded." };
    const body: unknown = await response.json();
    if (!isHomes(body)) return { ok: false, error: "The home list could not be loaded." };
    return { ok: true, data: body };
  } catch {
    return { ok: false, error: "The home list could not be loaded." };
  }
}

function isHomes(value: unknown): value is HomesResponse {
  if (typeof value !== "object" || value === null) return false;
  return Array.isArray((value as { homes?: unknown }).homes);
}

function initials(name: string): string {
  const parts = name.split(" ").filter((part) => part.length > 0);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "—";
}
