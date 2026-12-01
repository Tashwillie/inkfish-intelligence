import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { confirmImportAction, createImportAction } from "./actions";
import {
  ImportScreen,
  type ImportDetail,
  type ImportSummary,
} from "./import-screen";

export const metadata = { title: "Data import · Inkfish Intelligence" };

type ListResponse = { imports: ImportSummary[] };

export default async function DataImportPage({
  searchParams,
}: {
  searchParams: Promise<{
    importId?: string;
    flash?: string;
    error?: string;
  }>;
}) {
  const gate = await guardPage("data_import");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const list = await loadList(sealed);
  const detail = query.importId ? await loadDetail(sealed, query.importId) : null;

  return (
    <AppShell
      crumbs={["Settings", "Data import"]}
      context="Settings"
      activeLabel="Data import"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Organisation",
      }}
    >
      <ImportScreen
        summary={gate.copy.summary}
        imports={list.ok ? list.data.imports : []}
        detail={detail?.ok ? detail.data : null}
        flash={flashMessage(query.flash)}
        error={
          query.error
            ? decodeURIComponent(query.error)
            : list.ok
              ? detail && !detail.ok
                ? detail.error
                : null
              : list.error
        }
        createImportAction={createImportAction}
        confirmImportAction={confirmImportAction}
      />
    </AppShell>
  );
}

async function loadList(
  sealed: string | undefined,
): Promise<{ ok: true; data: ListResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Imports could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/imports`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "Imports could not be loaded." };
    return { ok: true, data: (await response.json()) as ListResponse };
  } catch {
    return { ok: false, error: "Imports could not be loaded." };
  }
}

async function loadDetail(
  sealed: string | undefined,
  importId: string,
): Promise<{ ok: true; data: ImportDetail } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "That import could not be loaded." };
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/imports/${importId}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "That import could not be loaded." };
    return { ok: true, data: (await response.json()) as ImportDetail };
  } catch {
    return { ok: false, error: "That import could not be loaded." };
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "validated") return "CSV checked. Nothing has been written yet.";
  if (value === "confirmed") return "Import confirmed. Accepted rows are now live.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
