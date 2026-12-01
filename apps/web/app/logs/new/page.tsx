import { cookies } from "next/headers";
import { AppShell } from "../../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { AccessDenied } from "../../../components/work-surface";
import { NewLogScreen, type PersonOption, type StandardOption } from "./new-log-screen";

export const metadata = { title: "New daily log · Inkfish Intelligence" };

export default async function NewLogPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const gate = await guardPage("new_log");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const people = await loadPeople(sealed);
  const standards = await loadStandards(sealed);

  return (
    <AppShell
      crumbs={["Daily logs", "New log"]}
      context="Care"
      activeLabel="Daily logs"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "New log",
      }}
    >
      <NewLogScreen
        summary={gate.copy.summary}
        people={people}
        standards={standards}
        defaultOccurredAt={localDateTimeValue(new Date())}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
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
    const body = (await response.json()) as {
      people?: Array<{ id: string; preferredName: string; homeName: string }>;
    };
    return Array.isArray(body.people)
      ? body.people.map((person) => ({
          id: person.id,
          preferredName: person.preferredName,
          homeName: person.homeName,
        }))
      : [];
  } catch {
    return [];
  }
}

async function loadStandards(sealed: string | undefined): Promise<StandardOption[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/logs/standards`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { standards?: StandardOption[] };
    return Array.isArray(body.standards) ? body.standards : [];
  } catch {
    return [];
  }
}

function localDateTimeValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
