import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import {
  SafeguardingDetailScreen,
  type NamedPersonOption,
  type SafeguardingDetailView,
} from "./safeguarding-detail-screen";

export const metadata = { title: "Safeguarding or complaint · Inkfish Intelligence" };

export default async function SafeguardingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ recordId: string }>;
  searchParams: Promise<{ flash?: string; error?: string }>;
}) {
  const gate = await guardPage("safeguarding_detail");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const { recordId } = await params;
  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const [loaded, namedPeople] = await Promise.all([
    loadRecord(sealed, recordId),
    loadNamedPeople(sealed),
  ]);

  if (!loaded.ok) {
    return (
      <AppShell
        crumbs={["Safeguarding", "Record"]}
        context="Care"
        activeLabel="Safeguarding"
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
    gate.session.role === "registered_manager" || gate.session.role === "responsible_individual";

  return (
    <AppShell
      crumbs={["Safeguarding", loaded.data.ref]}
      context="Care"
      activeLabel="Safeguarding"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <SafeguardingDetailScreen
        summary={gate.copy.summary}
        record={loaded.data}
        namedPeople={namedPeople}
        canSign={canSign}
        sessionUserId={gate.session.userId}
        flash={flashMessage(query.flash)}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
}

async function loadRecord(
  sealed: string | undefined,
  recordId: string,
): Promise<{ ok: true; data: SafeguardingDetailView } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "That record could not be loaded." };
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/safeguarding/${recordId}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "That record could not be loaded." };
    return { ok: true, data: (await response.json()) as SafeguardingDetailView };
  } catch {
    return { ok: false, error: "That record could not be loaded." };
  }
}

async function loadNamedPeople(sealed: string | undefined): Promise<NamedPersonOption[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/safeguarding?tab=all`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { people?: NamedPersonOption[] };
    return Array.isArray(body.people) ? [...body.people] : [];
  } catch {
    return [];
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
