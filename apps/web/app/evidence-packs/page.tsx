import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { EvidencePacksScreen, type PackChild, type PackItem } from "./evidence-screen";

export const metadata = { title: "Evidence packs · Inkfish Intelligence" };

export default async function EvidencePacksPage() {
  const gate = await guardPage("evidence_packs");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadPacks(sealed);
  const people = await loadPeople(sealed);
  return (
    <AppShell
      crumbs={["Admin", "Evidence packs"]}
      context="Evidence packs"
      activeLabel="Evidence packs"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Evidence",
      }}
    >
      <EvidencePacksScreen
        summary={gate.copy.summary}
        people={people}
        packs={loaded.ok ? loaded.packs : []}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadPacks(sealed: string | undefined): Promise<{ ok: true; packs: PackItem[] } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Packs could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/evidence-packs`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "Packs could not be loaded." };
    const body = (await response.json()) as { packs?: PackItem[] };
    return { ok: true, packs: Array.isArray(body.packs) ? body.packs : [] };
  } catch {
    return { ok: false, error: "Packs could not be loaded." };
  }
}

async function loadPeople(sealed: string | undefined): Promise<PackChild[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/young-people`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { people?: Array<{ id?: string; preferredName?: string; homeName?: string }> };
    if (!Array.isArray(body.people)) return [];
    return body.people.flatMap((person) => {
      if (!person.id || !person.preferredName) return [];
      return [{ id: person.id, preferredName: person.preferredName, homeName: person.homeName ?? "Home" }];
    });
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
