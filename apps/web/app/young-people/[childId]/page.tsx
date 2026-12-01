import { cookies } from "next/headers";
import { AppShell } from "../../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { AccessDenied } from "../../../components/work-surface";
import type { YoungPersonRow } from "../young-people-screen";
import { YoungPersonScreen, type ChronologyRow } from "./young-person-screen";

export const metadata = { title: "Young person record · Inkfish Intelligence" };

type RecordResponse = {
  person: YoungPersonRow;
  chronology: ChronologyRow[];
};

export default async function YoungPersonPage({
  params,
  searchParams,
}: {
  params: Promise<{ childId: string }>;
  searchParams: Promise<{ type?: string; from?: string; to?: string }>;
}) {
  const gate = await guardPage("young_person");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const { childId } = await params;
  const query = await searchParams;
  const type = query.type ?? "";
  const from = query.from ?? "";
  const to = query.to ?? "";
  const store = await cookies();
  const loaded = await loadPerson(store.get(sessionCookieName)?.value, childId, type, from, to);
  const name = loaded.ok ? loaded.data.person.preferredName : "Young person";

  return (
    <AppShell
      crumbs={["Young people", name]}
      context="Care"
      activeLabel="Young people"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: name,
      }}
    >
      <YoungPersonScreen
        summary={gate.copy.summary}
        person={loaded.ok ? loaded.data.person : null}
        chronology={loaded.ok ? loaded.data.chronology : []}
        type={type}
        from={from}
        to={to}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadPerson(
  sealed: string | undefined,
  childId: string,
  type: string,
  from: string,
  to: string,
): Promise<{ ok: true; data: RecordResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "This young person record could not be loaded." };
  const query = new URLSearchParams();
  if (type) query.set("type", type);
  if (from) query.set("from", `${from}T00:00:00.000Z`);
  if (to) query.set("to", `${to}T23:59:59.999Z`);
  const suffix = query.toString() ? `?${query}` : "";
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/young-people/${childId}${suffix}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (response.status === 404) return { ok: false, error: "That young person could not be found." };
    if (!response.ok) return { ok: false, error: "This young person record could not be loaded." };
    const body: unknown = await response.json();
    if (!isRecord(body)) return { ok: false, error: "This young person record could not be loaded." };
    return { ok: true, data: body };
  } catch {
    return { ok: false, error: "This young person record could not be loaded." };
  }
}

function isRecord(value: unknown): value is RecordResponse {
  if (typeof value !== "object" || value === null) return false;
  const record = value as { person?: unknown; chronology?: unknown };
  return typeof record.person === "object" && record.person !== null && Array.isArray(record.chronology);
}

function initials(name: string): string {
  const parts = name.split(" ").filter((part) => part.length > 0);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "—";
}
