import { cookies } from "next/headers";
import { AppShell } from "../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { AccessDenied } from "../../components/work-surface";
import {
  IncidentsScreen,
  type IncidentFigures,
  type IncidentListRow,
} from "./incidents-screen";

export const metadata = { title: "Incidents · Inkfish Intelligence" };

type ListResponse = {
  incidents: readonly IncidentListRow[];
  figures: IncidentFigures;
};

export default async function IncidentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; flash?: string }>;
}) {
  const gate = await guardPage("incidents");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const tab = parseTab(query.tab);
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadIncidents(sealed, tab);

  return (
    <AppShell
      crumbs={["Care", "Incidents"]}
      context="Care"
      activeLabel="Incidents"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <IncidentsScreen
        summary={gate.copy.summary}
        incidents={loaded.ok ? loaded.data.incidents : []}
        figures={
          loaded.ok
            ? loaded.data.figures
            : {
                open: 0,
                openHigh: 0,
                thisMonth: 0,
                physicalInterventions: 0,
                missingEpisodes: 0,
                reg40Sent: 0,
              }
        }
        tab={tab}
        loadError={loaded.ok ? null : loaded.error}
        flash={flashMessage(query.flash)}
      />
    </AppShell>
  );
}

function parseTab(value: string | undefined): string {
  if (value === "open" || value === "physical" || value === "missing" || value === "notifiable") {
    return value;
  }
  return "all";
}

async function loadIncidents(
  sealed: string | undefined,
  tab: string,
): Promise<{ ok: true; data: ListResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The incidents list could not be loaded." };
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/incidents?tab=${encodeURIComponent(tab)}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "The incidents list could not be loaded." };
    return { ok: true, data: (await response.json()) as ListResponse };
  } catch {
    return { ok: false, error: "The incidents list could not be loaded." };
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "signed") return "That record is signed.";
  if (value === "submitted") return "Sent for review.";
  if (value === "saved") return "Draft saved.";
  if (value === "notified") return "Notification recorded.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
