import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { AgreementsScreen, type AgreementItem } from "./agreements-screen";

export const metadata = { title: "Agreements and access · Inkfish Intelligence" };

export default async function AgreementsPage() {
  const gate = await guardPage("agreements");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const loaded = await loadAgreements(store.get(sessionCookieName)?.value);
  const canRecord = gate.session.role !== "commissioner";
  return (
    <AppShell
      crumbs={["Portal", "Agreements"]}
      context="Agreements"
      activeLabel={canRecord ? "Agreements" : "Agreements & access"}
      navMode={canRecord ? "provider" : "commissioner"}
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Agreements",
      }}
    >
      <AgreementsScreen
        summary={gate.copy.summary}
        agreements={loaded.ok ? loaded.agreements : []}
        canRecord={canRecord}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadAgreements(
  sealed: string | undefined,
): Promise<{ ok: true; agreements: AgreementItem[] } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Agreements could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/agreements`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "Agreements could not be loaded." };
    const body = (await response.json()) as { agreements?: AgreementItem[] };
    return { ok: true, agreements: Array.isArray(body.agreements) ? body.agreements : [] };
  } catch {
    return { ok: false, error: "Agreements could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
