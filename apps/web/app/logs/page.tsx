import { cookies } from "next/headers";
import { AppShell } from "../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { AccessDenied } from "../../components/work-surface";
import { DailyLogsScreen, type DayGroup, type HomeOption, type LogRow } from "./daily-logs-screen";

export const metadata = { title: "Daily logs · Inkfish Intelligence" };

type ListResponse = {
  logs: readonly LogRow[];
  day: readonly DayGroup[];
  standards: readonly { code: string; title: string }[];
};

export default async function DailyLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; homeId?: string; mine?: string; date?: string; flash?: string }>;
}) {
  const gate = await guardPage("daily_logs");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const status = query.status ?? "all";
  const homeId = query.homeId || null;
  const mine = query.mine === "1";
  const date = query.date ?? "";
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadLogs(sealed, status, homeId, mine, date);
  const homes = await loadHomes(sealed);
  const canSign =
    gate.session.role === "shift_lead" ||
    gate.session.role === "registered_manager" ||
    gate.session.role === "responsible_individual";

  return (
    <AppShell
      crumbs={["Care", "Daily logs"]}
      context="Care"
      activeLabel="Daily logs"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <DailyLogsScreen
        summary={gate.copy.summary}
        logs={loaded.ok ? loaded.data.logs : []}
        day={loaded.ok ? loaded.data.day : []}
        homes={homes}
        status={status}
        homeId={homeId}
        mine={mine}
        date={date}
        canSign={canSign}
        loadError={loaded.ok ? null : loaded.error}
        flash={flashMessage(query.flash)}
      />
    </AppShell>
  );
}

async function loadLogs(
  sealed: string | undefined,
  status: string,
  homeId: string | null,
  mine: boolean,
  date: string,
): Promise<{ ok: true; data: ListResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The daily logs list could not be loaded." };
  const query = new URLSearchParams({ status });
  if (homeId) query.set("homeId", homeId);
  if (mine) query.set("mine", "1");
  if (date) query.set("date", date);
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/logs?${query}`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "The daily logs list could not be loaded." };
    return { ok: true, data: (await response.json()) as ListResponse };
  } catch {
    return { ok: false, error: "The daily logs list could not be loaded." };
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

function flashMessage(value: string | undefined): string | null {
  if (value === "signed") return "That log is signed.";
  if (value === "submitted") return "That log was sent for sign-off.";
  if (value === "saved") return "Draft saved.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
