import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AppShell } from "../../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { AccessDenied } from "../../../components/work-surface";
import { IncidentDetailScreen, type IncidentDetailView } from "./incident-detail-screen";

export const metadata = { title: "Incident · Inkfish Intelligence" };

export default async function IncidentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ recordId: string }>;
  searchParams: Promise<{ flash?: string; error?: string }>;
}) {
  const gate = await guardPage("incident_detail");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const { recordId } = await params;
  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const incident = await loadIncident(sealed, recordId);
  if (!incident) notFound();

  const canReview =
    gate.session.role === "shift_lead" ||
    gate.session.role === "registered_manager" ||
    gate.session.role === "responsible_individual";

  return (
    <AppShell
      crumbs={["Incidents", incident.ref]}
      context="Care"
      activeLabel="Incidents"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: incident.homeName,
      }}
    >
      <IncidentDetailScreen
        summary={gate.copy.summary}
        incident={incident}
        canReview={canReview}
        flash={flashMessage(query.flash)}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
}

async function loadIncident(
  sealed: string | undefined,
  recordId: string,
): Promise<IncidentDetailView | null> {
  if (!sealed) return null;
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/incidents/${recordId}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (response.status === 404) return null;
    if (!response.ok) return null;
    return (await response.json()) as IncidentDetailView;
  } catch {
    return null;
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "signed") return "That record is signed.";
  if (value === "submitted") return "Sent for review.";
  if (value === "notified") return "Notification recorded.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
