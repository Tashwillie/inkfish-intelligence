import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { ReadinessScreen, type StandardRollup } from "./readiness-screen";

export const metadata = { title: "Ofsted readiness · Inkfish Intelligence" };

export default async function ReadinessPage() {
  const gate = await guardPage("readiness");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const loaded = await loadBoard(store.get(sessionCookieName)?.value);
  return (
    <AppShell
      crumbs={["Quality", "Ofsted readiness"]}
      context="Quality"
      activeLabel="Ofsted readiness"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Quality",
      }}
    >
      <ReadinessScreen
        summary={gate.copy.summary}
        standards={loaded.ok ? loaded.standards : []}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadBoard(
  sealed: string | undefined,
): Promise<{ ok: true; standards: StandardRollup[] } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Readiness could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/compliance/readiness`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "Readiness could not be loaded." };
    const body = (await response.json()) as { standards?: StandardRollup[] };
    return { ok: true, standards: Array.isArray(body.standards) ? body.standards : [] };
  } catch {
    return { ok: false, error: "Readiness could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
