import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { KeyWorkDetailScreen, type KeyWorkDetailView } from "./key-work-detail-screen";

export const metadata = { title: "Key work or family time · Inkfish Intelligence" };

export default async function KeyWorkDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ recordId: string }>;
  searchParams: Promise<{ flash?: string; error?: string }>;
}) {
  const gate = await guardPage("key_work_detail");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const { recordId } = await params;
  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadNote(sealed, recordId);
  if (!loaded.ok) {
    return (
      <AppShell
        crumbs={["Family time & key work", "Note"]}
        context="Care"
        activeLabel="Family time & key work"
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
      crumbs={["Family time & key work", loaded.data.ref]}
      context="Care"
      activeLabel="Family time & key work"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <KeyWorkDetailScreen
        summary={gate.copy.summary}
        note={loaded.data}
        canSign={canSign}
        flash={flashMessage(query.flash)}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
}

async function loadNote(
  sealed: string | undefined,
  recordId: string,
): Promise<{ ok: true; data: KeyWorkDetailView } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "That note could not be loaded." };
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/key-work/${recordId}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "That note could not be loaded." };
    return { ok: true, data: (await response.json()) as KeyWorkDetailView };
  } catch {
    return { ok: false, error: "That note could not be loaded." };
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "signed") return "That note is signed.";
  if (value === "submitted") return "Sent for review.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
