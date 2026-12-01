import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import {
  SafeguardingScreen,
  type AlertablePerson,
  type SafeguardingFigures,
  type SafeguardingListRow,
} from "./safeguarding-screen";

export const metadata = { title: "Safeguarding & complaints · Inkfish Intelligence" };

type ListResponse = {
  records: readonly SafeguardingListRow[];
  figures: SafeguardingFigures;
  people: readonly AlertablePerson[];
};

export default async function SafeguardingPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; flash?: string }>;
}) {
  const gate = await guardPage("safeguarding");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const tab = parseTab(query.tab);
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadList(sealed, tab === "all" ? "open" : tab);

  return (
    <AppShell
      crumbs={["Care", "Safeguarding"]}
      context="Care"
      activeLabel="Safeguarding"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <SafeguardingScreen
        summary={gate.copy.summary}
        records={loaded.ok ? loaded.data.records : []}
        figures={
          loaded.ok
            ? loaded.data.figures
            : { openConcerns: 0, openComplaints: 0, allegations: 0, flagsWaiting: 0 }
        }
        people={loaded.ok ? loaded.data.people : []}
        tab={tab}
        loadError={loaded.ok ? null : loaded.error}
        flash={flashMessage(query.flash)}
      />
    </AppShell>
  );
}

function parseTab(value: string | undefined): string {
  if (value === "concerns" || value === "allegations" || value === "complaints") return value;
  return "all";
}

async function loadList(
  sealed: string | undefined,
  tab: string,
): Promise<{ ok: true; data: ListResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The safeguarding list could not be loaded." };
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/safeguarding?tab=${encodeURIComponent(tab)}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "The safeguarding list could not be loaded." };
    return { ok: true, data: (await response.json()) as ListResponse };
  } catch {
    return { ok: false, error: "The safeguarding list could not be loaded." };
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "signed") return "That record is signed.";
  if (value === "submitted") return "Sent for review. Named people have been flagged where required.";
  if (value === "flagged") return "Named people have been flagged.";
  if (value === "acked") return "Flag acknowledged.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
