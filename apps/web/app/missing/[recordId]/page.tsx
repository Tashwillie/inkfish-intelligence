import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AppShell } from "../../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { AccessDenied } from "../../../components/work-surface";
import { MissingDetailScreen, type MissingDetailView } from "./missing-detail-screen";

export const metadata = { title: "Missing episode · Inkfish Intelligence" };

export default async function MissingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ recordId: string }>;
  searchParams: Promise<{ flash?: string; error?: string }>;
}) {
  const gate = await guardPage("missing_detail");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const { recordId } = await params;
  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const episode = await loadEpisode(sealed, recordId);
  if (!episode) notFound();

  const canSign =
    gate.session.role === "shift_lead" ||
    gate.session.role === "registered_manager" ||
    gate.session.role === "responsible_individual";

  return (
    <AppShell
      crumbs={["Incidents", episode.ref]}
      context="Care"
      activeLabel="Incidents"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: episode.homeName,
      }}
    >
      <MissingDetailScreen
        summary={gate.copy.summary}
        episode={episode}
        canSign={canSign}
        flash={flashMessage(query.flash)}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
}

async function loadEpisode(
  sealed: string | undefined,
  recordId: string,
): Promise<MissingDetailView | null> {
  if (!sealed) return null;
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/missing/${recordId}`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as MissingDetailView;
  } catch {
    return null;
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "step") return "Protocol step recorded.";
  if (value === "update") return "Update added to the live log.";
  if (value === "returned") return "Return recorded. Safe and well check is next.";
  if (value === "pack") return "Police summary saved.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
