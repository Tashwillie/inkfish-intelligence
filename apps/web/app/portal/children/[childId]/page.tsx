import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../../components/app-shell";
import { AccessDenied } from "../../../../components/work-surface";
import { guardPage } from "../../../../lib/page-guard";
import { sessionCookieName } from "../../../../lib/session";
import { ChildPackScreen, type ChildPack } from "./pack-screen";

export const metadata = { title: "Evidence pack · Inkfish Intelligence" };

export default async function ChildPackPage({ params }: { params: Promise<{ childId: string }> }) {
  const gate = await guardPage("portal");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const { childId } = await params;
  const store = await cookies();
  const loaded = await loadPack(store.get(sessionCookieName)?.value, childId);
  if (!loaded) return <AccessDenied href="/portal" />;
  return (
    <AppShell
      crumbs={["Portal", loaded.reference]}
      context="Child evidence pack"
      activeLabel="Children placed"
      navMode="commissioner"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Authority",
      }}
    >
      <ChildPackScreen reference={loaded.reference} packs={loaded.packs} />
    </AppShell>
  );
}

async function loadPack(
  sealed: string | undefined,
  childId: string,
): Promise<{ reference: string; packs: ChildPack[] } | null> {
  if (!sealed) return null;
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/portal/children/${childId}`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { reference?: string; packs?: ChildPack[] };
    if (!body.reference) return null;
    return { reference: body.reference, packs: Array.isArray(body.packs) ? body.packs : [] };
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
