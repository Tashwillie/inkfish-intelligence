import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { DraftsScreen, type AiDraftItem } from "./drafts-screen";

export const metadata = { title: "AI drafts · Inkfish Intelligence" };

export default async function DraftsPage() {
  const gate = await guardPage("ai_drafts");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const loaded = await loadDrafts(store.get(sessionCookieName)?.value);
  return (
    <AppShell
      crumbs={["Quality", "AI drafts"]}
      context="Quality"
      activeLabel="AI drafts"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Drafts",
      }}
    >
      <DraftsScreen summary={gate.copy.summary} drafts={loaded.ok ? loaded.drafts : []} loadError={loaded.ok ? null : loaded.error} />
    </AppShell>
  );
}

async function loadDrafts(
  sealed: string | undefined,
): Promise<{ ok: true; drafts: AiDraftItem[] } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Drafts could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/ai/drafts`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "Drafts could not be loaded." };
    const body = (await response.json()) as { drafts?: AiDraftItem[] };
    return { ok: true, drafts: Array.isArray(body.drafts) ? body.drafts : [] };
  } catch {
    return { ok: false, error: "Drafts could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
