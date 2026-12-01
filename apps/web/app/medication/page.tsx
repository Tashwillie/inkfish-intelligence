import { cookies } from "next/headers";
import { isMedicationMarEnabled, landingFor, roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import {
  MedicationScreen,
  type MarChart,
  type MedicationFigures,
  type MedicationListRow,
  type PersonOption,
} from "./medication-screen";

export const metadata = { title: "Medication · Inkfish Intelligence" };

type BoardResponse = {
  figures: MedicationFigures;
  due: readonly MedicationListRow[];
  today: readonly MedicationListRow[];
  mar: MarChart | null;
};

export default async function MedicationPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    flash?: string;
    error?: string;
    childId?: string;
    weekStart?: string;
    focus?: string;
  }>;
}) {
  const gate = await guardPage("medication");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  // DECISION-9
  if (!isMedicationMarEnabled()) {
    return (
      <AccessDenied
        href={landingFor({
          role: gate.session.role,
          homeIds: gate.session.homeIds,
          authorityId: gate.session.authorityId,
        }).path}
      />
    );
  }

  const query = await searchParams;
  const tab = query.tab === "mar" ? "mar" : "today";
  const defaultOutcome = query.focus === "error" ? "error" : "given";
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadBoard(sealed, query.childId, query.weekStart);
  const people = await loadPeople(sealed);

  return (
    <AppShell
      crumbs={["Care", "Medication"]}
      context="Care"
      activeLabel="Medication"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <MedicationScreen
        summary={gate.copy.summary}
        figures={
          loaded.ok
            ? loaded.data.figures
            : { dueNow: 0, givenToday: 0, prnUsed7Days: 0, errors90Days: 0 }
        }
        due={loaded.ok ? loaded.data.due : []}
        today={loaded.ok ? loaded.data.today : []}
        mar={loaded.ok ? loaded.data.mar : null}
        people={people}
        tab={tab}
        defaultOccurredAt={localDateTimeValue(new Date())}
        defaultOutcome={defaultOutcome}
        defaultChildId={
          query.childId ??
          people[0]?.id ??
          (loaded.ok ? (loaded.data.mar?.childId ?? loaded.data.today[0]?.childId ?? "") : "")
        }
        loadError={loaded.ok ? null : loaded.error}
        flash={flashMessage(query.flash)}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
}

async function loadBoard(
  sealed: string | undefined,
  childId: string | undefined,
  weekStart: string | undefined,
): Promise<{ ok: true; data: BoardResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The medication board could not be loaded." };
  try {
    const params = new URLSearchParams();
    if (childId) params.set("childId", childId);
    if (weekStart) params.set("weekStart", weekStart);
    const suffix = params.size > 0 ? `?${params}` : "";
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/medication${suffix}`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "The medication board could not be loaded." };
    return { ok: true, data: (await response.json()) as BoardResponse };
  } catch {
    return { ok: false, error: "The medication board could not be loaded." };
  }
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

function flashMessage(value: string | undefined): string | null {
  if (value === "given") return "Administration signed with two checkers.";
  if (value === "prn") return "PRN recorded with two signatures.";
  if (value === "error") return "Medication error recorded.";
  return null;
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
