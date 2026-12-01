import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { RequestsScreen, type ThreadMessage } from "./requests-screen";

export const metadata = { title: "Requests · Inkfish Intelligence" };

export default async function RequestsPage() {
  const gate = await guardPage("portal_requests");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const loaded = await loadThread(store.get(sessionCookieName)?.value);
  const canReply = gate.session.role !== "commissioner";
  return (
    <AppShell
      crumbs={["Portal", "Requests"]}
      context="Requests"
      activeLabel="Referrals & requests"
      navMode={canReply ? "provider" : "commissioner"}
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Requests",
      }}
    >
      <RequestsScreen
        summary={gate.copy.summary}
        messages={loaded.ok ? loaded.messages : []}
        canReply={canReply}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadThread(
  sealed: string | undefined,
): Promise<{ ok: true; messages: ThreadMessage[] } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Requests could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/portal/requests`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "Requests could not be loaded." };
    const body = (await response.json()) as { messages?: ThreadMessage[] };
    return { ok: true, messages: Array.isArray(body.messages) ? body.messages : [] };
  } catch {
    return { ok: false, error: "Requests could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
