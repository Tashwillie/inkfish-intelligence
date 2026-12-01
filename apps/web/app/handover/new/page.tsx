import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { NewHandoverScreen, type HomeOption } from "./new-handover-screen";

export const metadata = { title: "Start handover · Inkfish Intelligence" };

export default async function NewHandoverPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const gate = await guardPage("new_handover");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const homes: HomeOption[] = gate.session.homeIds.map((id, index) => ({
    id,
    name: gate.session.homeIds.length === 1 ? "Your home" : `Home ${index + 1}`,
  }));
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const namedHomes = await loadHomes(sealed, homes);

  return (
    <AppShell
      crumbs={["Handover", "New"]}
      context="My work"
      activeLabel="Handover"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <NewHandoverScreen
        summary={gate.copy.summary}
        homes={namedHomes}
        defaultHomeId={namedHomes[0]?.id ?? ""}
        defaultOccurredAt={localDateTimeValue(new Date())}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
}

async function loadHomes(sealed: string | undefined, fallback: HomeOption[]): Promise<HomeOption[]> {
  if (!sealed) return fallback;
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/homes`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return fallback;
    const body = (await response.json()) as { homes?: { id: string; name: string }[] };
    if (!Array.isArray(body.homes) || body.homes.length === 0) return fallback;
    return body.homes.map((home) => ({ id: home.id, name: home.name }));
  } catch {
    return fallback;
  }
}

function localDateTimeValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
