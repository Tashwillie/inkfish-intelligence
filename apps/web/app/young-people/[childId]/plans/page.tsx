import { cookies } from "next/headers";
import { AppShell } from "../../../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../../../lib/page-guard";
import { sessionCookieName } from "../../../../lib/session";
import { AccessDenied } from "../../../../components/work-surface";
import type { StatusTone } from "../../../../components/status-chip";
import type { YoungPersonRow } from "../../young-people-screen";
import { CarePlanScreen, type CarePlanView, type PlanVersionRow } from "./care-plan-screen";

export const metadata = { title: "Care and placement plan · Inkfish Intelligence" };

type ApiResponse = {
  person: YoungPersonRow;
  care: ApiPlan | null;
  placement: ApiPlan | null;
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
    sections?: CarePlanView["sections"];
    targets?: CarePlanView["targets"];
    purpose?: string;
    matchingNotes?: string;
    reviewNotes?: string;
  };
};

export default async function CarePlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ childId: string }>;
  searchParams: Promise<{ section?: string }>;
}) {
  const gate = await guardPage("care_plan");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const { childId } = await params;
  const query = await searchParams;
  const store = await cookies();
  const loaded = await loadPlans(store.get(sessionCookieName)?.value, childId);
  const name = loaded.ok ? loaded.data.person.preferredName : "Young person";

  return (
    <AppShell
      crumbs={["Young people", "Care plan"]}
      context="Care"
      activeLabel="Young people"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: name,
      }}
    >
      <CarePlanScreen
        summary={gate.copy.summary}
        view={loaded.ok ? toView(loaded.data) : null}
        sectionId={query.section ?? ""}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadPlans(
  session: string | undefined,
  childId: string,
): Promise<{ ok: true; data: ApiResponse } | { ok: false; error: string }> {
  if (!session) return { ok: false, error: "Sign in again to load this plan." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/young-people/${childId}/plans`, {
      headers: { authorization: `Bearer ${session}` },
      cache: "no-store",
    });
    if (response.status === 404) return { ok: false, error: "That young person could not be found." };
    if (!response.ok) return { ok: false, error: "The care and placement plan could not be loaded." };
    return { ok: true, data: (await response.json()) as ApiResponse };
  } catch {
    return { ok: false, error: "The care and placement plan could not be loaded." };
  }
}

function toView(data: ApiResponse): CarePlanView {
  const careDoc = data.care?.document.kind === "care" ? data.care.document : null;
  const placementDoc = data.placement?.document.kind === "placement" ? data.placement.document : null;
  const careReview = reviewMeta(data.care?.reviewDue ?? null);
  return {
    person: data.person,
    careVersion: data.care?.version ?? null,
    careReviewDue: data.care?.reviewDue ?? null,
    careReviewLabel: careReview.label,
    careReviewTone: careReview.tone,
    sections: careDoc?.sections ?? [],
    targets: careDoc?.targets ?? [],
    placementPurpose: placementDoc?.purpose ?? "",
    placementMatching: placementDoc?.matchingNotes ?? "",
    placementReview: placementDoc?.reviewNotes ?? "",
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
