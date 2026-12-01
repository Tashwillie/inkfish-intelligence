import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { NewKeyWorkScreen, type PersonOption } from "./new-key-work-screen";

export const metadata = { title: "New key work or family time · Inkfish Intelligence" };

export default async function NewKeyWorkPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; error?: string }>;
}) {
  const gate = await guardPage("new_key_work");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const people = await loadPeople(sealed);

  return (
    <AppShell
      crumbs={["Family time & key work", "New note"]}
      context="Care"
      activeLabel="Family time & key work"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <NewKeyWorkScreen
        summary={gate.copy.summary}
        people={people}
        defaultType={parseType(query.type)}
        defaultOccurredAt={localDateTimeValue(new Date())}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
}

function parseType(value: string | undefined): "key_work" | "family_time" | "voice_of_child" {
  if (value === "family_time" || value === "voice_of_child") return value;
  return "key_work";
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
