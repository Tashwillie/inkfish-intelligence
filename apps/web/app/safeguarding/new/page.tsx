import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import {
  NewSafeguardingScreen,
  type NamedPersonOption,
  type PersonOption,
} from "./new-safeguarding-screen";

export const metadata = { title: "Record concern or complaint · Inkfish Intelligence" };

export default async function NewSafeguardingPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; error?: string }>;
}) {
  const gate = await guardPage("new_safeguarding");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const [people, namedPeople] = await Promise.all([loadPeople(sealed), loadNamedPeople(sealed)]);

  return (
    <AppShell
      crumbs={["Safeguarding", "New record"]}
      context="Care"
      activeLabel="Safeguarding"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <NewSafeguardingScreen
        summary={gate.copy.summary}
        people={people}
        namedPeople={namedPeople}
        defaultType={parseType(query.type)}
        defaultOccurredAt={localDateTimeValue(new Date())}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
}

function parseType(value: string | undefined): "safeguarding_concern" | "complaint" {
  if (value === "complaint") return "complaint";
  return "safeguarding_concern";
}

async function loadPeople(sealed: string | undefined): Promise<PersonOption[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/young-people?status=current`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return [];
    const body = (await response.json()) as { people?: PersonOption[] };
    return Array.isArray(body.people) ? [...body.people] : [];
  } catch {
    return [];
  }
}

async function loadNamedPeople(sealed: string | undefined): Promise<NamedPersonOption[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/safeguarding?tab=all`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { people?: NamedPersonOption[] };
    return Array.isArray(body.people) ? [...body.people] : [];
  } catch {
    return [];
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
