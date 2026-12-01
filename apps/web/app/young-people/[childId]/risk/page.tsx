import { cookies } from "next/headers";
import { AppShell } from "../../../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../../../lib/page-guard";
import { sessionCookieName } from "../../../../lib/session";
import { AccessDenied } from "../../../../components/work-surface";
import type { StatusTone } from "../../../../components/status-chip";
import type { YoungPersonRow } from "../../young-people-screen";
import type { PlanVersionRow } from "../plans/care-plan-screen";
import { RiskScreen, type RiskView } from "./risk-screen";

export const metadata = { title: "Risk assessment · Inkfish Intelligence" };

type ApiResponse = {
  person: YoungPersonRow;
  current: ApiPlan | null;
  versions: readonly ApiPlan[];
};

type ApiPlan = {
  id: string;
  type: string;
  version: number;
  reviewDue: string | null;
  createdAt: string;
  document: {
    kind: string;
    risks?: RiskView["risks"];
    missingSteps?: RiskView["missingSteps"];
    changeSummary?: string;
  };
};

export default async function RiskAssessmentPage({ params }: { params: Promise<{ childId: string }> }) {
  const gate = await guardPage("risk_assessment");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const { childId } = await params;
  const store = await cookies();
  const loaded = await loadRisk(store.get(sessionCookieName)?.value, childId);
  const name = loaded.ok ? loaded.data.person.preferredName : "Young person";

  return (
    <AppShell
      crumbs={["Young people", "Risk"]}
      context="Care"
      activeLabel="Young people"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: name,
      }}
    >
      <RiskScreen
        summary={gate.copy.summary}
        view={loaded.ok ? toView(loaded.data) : null}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadRisk(
  session: string | undefined,
  childId: string,
): Promise<{ ok: true; data: ApiResponse } | { ok: false; error: string }> {
  if (!session) return { ok: false, error: "Sign in again to load this risk assessment." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/young-people/${childId}/risk`, {
      headers: { authorization: `Bearer ${session}` },
      cache: "no-store",
    });
    if (response.status === 404) return { ok: false, error: "That young person could not be found." };
    if (!response.ok) return { ok: false, error: "The risk assessment could not be loaded." };
    return { ok: true, data: (await response.json()) as ApiResponse };
  } catch {
    return { ok: false, error: "The risk assessment could not be loaded." };
  }
}

function toView(data: ApiResponse): RiskView {
  const doc = data.current?.document.kind === "risk" ? data.current.document : null;
  const meta = reviewMeta(data.current?.reviewDue ?? null);
  return {
    person: data.person,
    version: data.current?.version ?? null,
    reviewDue: data.current?.reviewDue ?? null,
    reviewLabel: meta.label,
    reviewTone: meta.tone,
    changeSummary: doc?.changeSummary ?? "",
    risks: doc?.risks ?? [],
    missingSteps: doc?.missingSteps ?? [],
    versions: data.versions.map(toVersionRow),
  };
}

function toVersionRow(plan: ApiPlan): PlanVersionRow {
  const meta = reviewMeta(plan.reviewDue);
  return {
    id: plan.id,
    type: plan.type,
    version: plan.version,
    reviewDue: plan.reviewDue,
    createdAt: plan.createdAt,
    reviewLabel: meta.label,
    reviewTone: meta.tone,
  };
}

function reviewMeta(reviewDue: string | null): { label: string; tone: StatusTone } {
  if (!reviewDue) return { label: "No review date", tone: "neutral" };
  const due = Date.parse(`${reviewDue}T00:00:00.000Z`);
  if (Number.isNaN(due)) return { label: "No review date", tone: "neutral" };
  const now = new Date();
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const days = Math.floor((due - start) / 86_400_000);
  if (days < 0) return { label: "Review overdue", tone: "red" };
  if (days <= 14) return { label: "Review due soon", tone: "amber" };
  return { label: "Plan in date", tone: "green" };
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
