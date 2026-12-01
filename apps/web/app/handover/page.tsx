import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { HandoverScreen, type HandoverListRow } from "./handover-screen";

export const metadata = { title: "Shift handover · Inkfish Intelligence" };

type ListResponse = {
  records: readonly HandoverListRow[];
  figures: { open: number; signedToday: number };
};

export default async function HandoverPage({
  searchParams,
}: {
  searchParams: Promise<{ flash?: string }>;
}) {
  const gate = await guardPage("handover");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadList(sealed);

  return (
    <AppShell
      crumbs={["My work", "Handover"]}
      context="My work"
      activeLabel="Handover"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <HandoverScreen
        summary={gate.copy.summary}
        records={loaded.ok ? loaded.data.records : []}
        figures={loaded.ok ? loaded.data.figures : { open: 0, signedToday: 0 }}
        loadError={loaded.ok ? null : loaded.error}
        flash={flashMessage(query.flash)}
      />
    </AppShell>
  );
}

async function loadList(
  sealed: string | undefined,
): Promise<{ ok: true; data: ListResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The handover list could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/handover`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "The handover list could not be loaded." };
    return { ok: true, data: (await response.json()) as ListResponse };
  } catch {
    return { ok: false, error: "The handover list could not be loaded." };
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
