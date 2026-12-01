import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { HandoverDetailScreen, type HandoverDetailView } from "./handover-detail-screen";

export const metadata = { title: "Handover · Inkfish Intelligence" };

export default async function HandoverDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ recordId: string }>;
  searchParams: Promise<{ flash?: string; error?: string }>;
}) {
  const gate = await guardPage("handover_detail");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const { recordId } = await params;
  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadRecord(sealed, recordId);

  if (!loaded.ok) {
    return (
      <AppShell
        crumbs={["Handover", "Record"]}
        context="My work"
        activeLabel="Handover"
        account={{
          name: gate.session.name,
          role: roleLabels[gate.session.role],
          initials: initials(gate.session.name),
          scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
        }}
      >
        <p role="alert" className="m-0 p-7 font-semibold text-[var(--status-red-fg)]">
          {loaded.error}
        </p>
      </AppShell>
    );
  }

  const canSign =
    gate.session.role === "shift_lead" ||
    gate.session.role === "registered_manager" ||
    gate.session.role === "responsible_individual";

  return (
    <AppShell
      crumbs={["Handover", loaded.data.ref]}
      context="My work"
      activeLabel="Handover"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <HandoverDetailScreen
        summary={gate.copy.summary}
        record={loaded.data}
        canSign={canSign}
        flash={flashMessage(query.flash)}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
}

async function loadRecord(
  sealed: string | undefined,
  recordId: string,
): Promise<{ ok: true; data: HandoverDetailView } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "That handover could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/handover/${recordId}`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "That handover could not be loaded." };
    return { ok: true, data: (await response.json()) as HandoverDetailView };
  } catch {
    return { ok: false, error: "That handover could not be loaded." };
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "signed") return "Shift signed off.";
  if (value === "submitted") return "Handover sent for shift sign-off.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
