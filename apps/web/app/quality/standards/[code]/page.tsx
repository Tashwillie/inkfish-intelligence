import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../../components/app-shell";
import { AccessDenied } from "../../../../components/work-surface";
import { guardPage } from "../../../../lib/page-guard";
import { sessionCookieName } from "../../../../lib/session";
import { StandardDetailScreen, type ReadinessResult, type StandardRollup } from "../../readiness-screen";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return { title: `${code} · Inkfish Intelligence` };
}

export default async function StandardPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const gate = await guardPage("standard_detail");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const store = await cookies();
  const loaded = await loadBoard(store.get(sessionCookieName)?.value);
  const standard = loaded.ok ? loaded.standards.find((item) => item.code === code) : undefined;
  const results = loaded.ok ? loaded.results.filter((item) => item.standardCode === code) : [];
  return (
    <AppShell
      crumbs={["Quality", code]}
      context="Quality"
      activeLabel="Ofsted readiness"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Quality",
      }}
    >
      <StandardDetailScreen
        code={code}
        title={standard?.title ?? "Quality standard"}
        results={results}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadBoard(sealed: string | undefined): Promise<
  { ok: true; standards: StandardRollup[]; results: ReadinessResult[] } | { ok: false; error: string }
> {
  if (!sealed) return { ok: false, error: "This standard could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/compliance/readiness`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "This standard could not be loaded." };
    const body = (await response.json()) as { standards?: StandardRollup[]; results?: ReadinessResult[] };
    return {
      ok: true,
      standards: Array.isArray(body.standards) ? body.standards : [],
      results: Array.isArray(body.results) ? body.results : [],
    };
  } catch {
    return { ok: false, error: "This standard could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
