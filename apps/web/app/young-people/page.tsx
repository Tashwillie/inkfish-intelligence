import { cookies } from "next/headers";
import { AppShell } from "../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { AccessDenied } from "../../components/work-surface";
import { YoungPeopleScreen, type HomeOption, type YoungPersonRow } from "./young-people-screen";

export const metadata = { title: "Young people · Inkfish Intelligence" };

type ListResponse = { people: YoungPersonRow[] };
type HomesResponse = { homes: HomeOption[] };

export default async function YoungPeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; homeId?: string }>;
}) {
  const gate = await guardPage("young_people");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const params = await searchParams;
  const status = params.status === "former" || params.status === "all" ? params.status : "current";
  const homeId = params.homeId && params.homeId.length > 0 ? params.homeId : null;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const [loaded, homes] = await Promise.all([
    loadPeople(sealed, status, homeId),
    loadHomes(sealed),
  ]);

  return (
    <AppShell
      crumbs={["Care", "Young people"]}
      context="Care"
      activeLabel="Young people"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Young people",
      }}
    >
      <YoungPeopleScreen
        summary={gate.copy.summary}
        people={loaded.ok ? loaded.data.people : []}
        homes={homes}
        status={status}
        homeId={homeId}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadPeople(
  sealed: string | undefined,
  status: string,
  homeId: string | null,
): Promise<{ ok: true; data: ListResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The young people list could not be loaded." };
  const query = new URLSearchParams({ status });
  if (homeId) query.set("homeId", homeId);
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/young-people?${query}`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "The young people list could not be loaded." };
    const body: unknown = await response.json();
    if (!isList(body)) return { ok: false, error: "The young people list could not be loaded." };
    return { ok: true, data: body };
  } catch {
    return { ok: false, error: "The young people list could not be loaded." };
  }
}

async function loadHomes(sealed: string | undefined): Promise<HomeOption[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/homes`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !Array.isArray((body as HomesResponse).homes)) return [];
    return (body as HomesResponse).homes.map((home) => ({ id: home.id, name: home.name }));
  } catch {
    return [];
  }
}

function isList(value: unknown): value is ListResponse {
  return typeof value === "object" && value !== null && Array.isArray((value as { people?: unknown }).people);
}

function initials(name: string): string {
  const parts = name.split(" ").filter((part) => part.length > 0);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "—";
}
