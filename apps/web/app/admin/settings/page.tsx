import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { saveAiAction, saveThresholdAction } from "./actions";
import { SettingsScreen, type OverdueItem, type ThresholdItem } from "./settings-screen";

export const metadata = { title: "Settings · Inkfish Intelligence" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const gate = await guardPage("settings");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const params = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const [thresholds, overdue, ai] = await Promise.all([loadThresholds(sealed), loadOverdue(sealed), loadAi(sealed)]);
  const loadError = !thresholds.ok ? thresholds.error : !overdue.ok ? overdue.error : null;

  return (
    <AppShell
      crumbs={["Admin", "Settings"]}
      context="Admin"
      activeLabel="Settings"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Organisation",
      }}
    >
      <SettingsScreen
        summary={gate.copy.summary}
        thresholds={thresholds.ok ? thresholds.items : []}
        overdue={overdue.ok ? overdue.items : []}
        loadError={loadError}
        formError={params.error ? decodeURIComponent(params.error) : null}
        saveThresholdAction={saveThresholdAction}
        aiEnabled={ai}
        {...(gate.session.role === "registered_manager" ? {} : { saveAiAction })}
      />
    </AppShell>
  );
}

async function loadAi(sealed: string | undefined): Promise<boolean> {
  if (!sealed) return true;
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/settings/ai`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return true;
    const body = (await response.json()) as { aiEnabled?: boolean };
    return body.aiEnabled !== false;
  } catch {
    return true;
  }
}

async function loadThresholds(
  sealed: string | undefined,
): Promise<{ ok: true; items: ThresholdItem[] } | { ok: false; error: string }> {
  return loadList(sealed, "/compliance/thresholds", "Thresholds could not be loaded.");
}

async function loadOverdue(
  sealed: string | undefined,
): Promise<{ ok: true; items: OverdueItem[] } | { ok: false; error: string }> {
  return loadList(sealed, "/compliance/overdue", "The overdue list could not be loaded.");
}

async function loadList<T>(
  sealed: string | undefined,
  path: string,
  error: string,
): Promise<{ ok: true; items: T[] } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}${path}`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error };
    const body = (await response.json()) as { items?: T[] };
    return { ok: true, items: Array.isArray(body.items) ? body.items : [] };
  } catch {
    return { ok: false, error };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  const second = parts[1] ?? "";
  return `${first[0] ?? ""}${second[0] ?? ""}`.toUpperCase();
}
