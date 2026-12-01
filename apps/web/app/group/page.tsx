import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { GroupScreen, type GroupHome } from "./group-screen";

export const metadata = { title: "Group overview · Inkfish Intelligence" };

export default async function GroupPage() {
  const gate = await guardPage("group");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const loaded = await loadHomes(store.get(sessionCookieName)?.value);
  return (
    <AppShell
      crumbs={["Overview", "Group overview"]}
      context="Overview"
      activeLabel="Group overview"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "All homes",
      }}
    >
      <GroupScreen summary={gate.copy.summary} homes={loaded.ok ? loaded.homes : []} loadError={loaded.ok ? null : loaded.error} />
    </AppShell>
  );
}

async function loadHomes(
  sealed: string | undefined,
): Promise<{ ok: true; homes: GroupHome[] } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The group overview could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/compliance/group`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "The group overview could not be loaded." };
    const body = (await response.json()) as { homes?: GroupHome[] };
    return { ok: true, homes: Array.isArray(body.homes) ? body.homes : [] };
  } catch {
    return { ok: false, error: "The group overview could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
