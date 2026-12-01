import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { addRecommendationAction, logVisitAction } from "./actions";
import { Reg44Screen, type HomeOption, type Reg44Visit } from "./reg44-screen";

export const metadata = { title: "Reg 44 visits · Inkfish Intelligence" };

export default async function Reg44Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const gate = await guardPage("reg44");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const params = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const [visits, homes] = await Promise.all([loadVisits(sealed), loadHomes(sealed)]);
  return (
    <AppShell
      crumbs={["Quality", "Reg 44 visits"]}
      context="Quality"
      activeLabel="Reg 44 & 45"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Quality",
      }}
    >
      <Reg44Screen
        summary={gate.copy.summary}
        visits={visits.ok ? visits.visits : []}
        homes={homes}
        loadError={visits.ok ? null : visits.error}
        formError={params.error ? decodeURIComponent(params.error) : null}
        logVisitAction={logVisitAction}
        addRecommendationAction={addRecommendationAction}
      />
    </AppShell>
  );
}

async function loadVisits(
  sealed: string | undefined,
): Promise<{ ok: true; visits: Reg44Visit[] } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Visits could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/compliance/reg44`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "Visits could not be loaded." };
    const body = (await response.json()) as { visits?: Reg44Visit[] };
    return { ok: true, visits: Array.isArray(body.visits) ? body.visits : [] };
  } catch {
    return { ok: false, error: "Visits could not be loaded." };
  }
}

async function loadHomes(sealed: string | undefined): Promise<HomeOption[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/homes`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { homes?: HomeOption[] };
    return Array.isArray(body.homes) ? body.homes : [];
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
