// T-024. FR-CHD-1. Versioned care, placement and risk plans with review dates.

import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { getYoungPersonSummary, type YoungPersonSummary } from "./young-people";

export type PlanType = "care" | "placement" | "risk" | "behaviour_support" | "missing_protocol";

export type PlanVersion = {
  id: string;
  type: PlanType;
  version: number;
  reviewDue: string | null;
  createdAt: string;
  document: PlanDocument;
};

export type CareSection = {
  id: string;
  title: string;
  status: "done" | "review" | "update";
  note: string;
  goingWell: string;
  worries: string;
  actions: string;
};

export type CareTarget = {
  target: string;
  measure: string;
  status: "on_track" | "behind" | "not_started";
};

export type CareDocument = {
  kind: "care";
  sections: readonly CareSection[];
  targets: readonly CareTarget[];
};

export type PlacementDocument = {
  kind: "placement";
  purpose: string;
  matchingNotes: string;
  reviewNotes: string;
};

export type RiskItem = {
  title: string;
  likelihood: "low" | "medium" | "high";
  impact: "low" | "medium" | "high";
  rating: "low" | "medium" | "high";
  controls: string;
  owner: string;
  reviewCadence: string;
};

export type MissingStep = {
  step: string;
  timing: string;
};

export type RiskDocument = {
  kind: "risk";
  risks: readonly RiskItem[];
  missingSteps: readonly MissingStep[];
  changeSummary: string;
};

export type PlanDocument = CareDocument | PlacementDocument | RiskDocument | { kind: "other"; text: string };

export type CarePlansView = {
  person: YoungPersonSummary;
  care: PlanVersion | null;
  placement: PlanVersion | null;
  versions: readonly PlanVersion[];
};

export type RiskAssessmentView = {
  person: YoungPersonSummary;
  current: PlanVersion | null;
  versions: readonly PlanVersion[];
};

const careRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getCarePlans(
  db: RequestDb,
  context: RequestContext,
  childId: string,
): Promise<CarePlansView> {
  assertCareAccess(context);
  if (!uuidPattern.test(childId)) throw new AccessDeniedError();

  const person = await getYoungPersonSummary(db, context, childId);
  const versions = await loadVersions(db, childId, ["care", "placement"]);
  return {
    person,
    care: latestOf(versions, "care"),
    placement: latestOf(versions, "placement"),
    versions,
  };
}

export async function getRiskAssessment(
  db: RequestDb,
  context: RequestContext,
  childId: string,
): Promise<RiskAssessmentView> {
  assertCareAccess(context);
  if (!uuidPattern.test(childId)) throw new AccessDeniedError();

  const person = await getYoungPersonSummary(db, context, childId);
  const versions = await loadVersions(db, childId, ["risk"]);
  return {
    person,
    current: latestOf(versions, "risk"),
    versions,
  };
}

export function reviewState(reviewDue: string | null, today = new Date()): "in_date" | "due_soon" | "overdue" | "none" {
  if (!reviewDue) return "none";
  const due = Date.parse(`${reviewDue}T00:00:00.000Z`);
  if (Number.isNaN(due)) return "none";
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const days = Math.floor((due - start) / 86_400_000);
  if (days < 0) return "overdue";
  if (days <= 14) return "due_soon";
  return "in_date";
}

async function loadVersions(
  db: RequestDb,
  childId: string,
  types: readonly PlanType[],
): Promise<PlanVersion[]> {
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      type: string;
      version: number;
      review_due: Date | null;
      created_at: Date;
      document: string | null;
    }>
  >`
    SELECT
      id::text,
      type,
      version,
      review_due,
      created_at,
      document
    FROM plan
    WHERE child_id = ${childId.toLowerCase()}::uuid
      AND type = ANY(${[...types]}::text[])
    ORDER BY type, version DESC
  `;

  return rows.map((row) => ({
    id: row.id,
    type: row.type as PlanType,
    version: row.version,
    reviewDue: row.review_due ? toIsoDate(row.review_due) : null,
    createdAt: row.created_at.toISOString(),
    document: parseDocument(row.type as PlanType, row.document),
  }));
}

function latestOf(versions: readonly PlanVersion[], type: PlanType): PlanVersion | null {
  return versions.find((plan) => plan.type === type) ?? null;
}

function parseDocument(type: PlanType, raw: string | null): PlanDocument {
  if (!raw || raw.trim().length === 0) {
    if (type === "care") return { kind: "care", sections: [], targets: [] };
    if (type === "placement") return { kind: "placement", purpose: "", matchingNotes: "", reviewNotes: "" };
    if (type === "risk") return { kind: "risk", risks: [], missingSteps: [], changeSummary: "" };
    return { kind: "other", text: "" };
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (type === "care") return parseCare(parsed);
    if (type === "placement") return parsePlacement(parsed);
    if (type === "risk") return parseRisk(parsed);
    return { kind: "other", text: raw };
  } catch {
    return { kind: "other", text: raw };
  }
}

function parseCare(value: unknown): CareDocument {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { kind: "care", sections: [], targets: [] };
  }
  const record = value as Record<string, unknown>;
  const sections: CareSection[] = Array.isArray(record.sections)
    ? record.sections.flatMap((entry): CareSection[] => {
        if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return [];
        const section = entry as Record<string, unknown>;
        const status: CareSection["status"] =
          section.status === "review" || section.status === "update" || section.status === "done"
            ? section.status
            : "done";
        return [
          {
            id: stringField(section.id),
            title: stringField(section.title),
            status,
            note: stringField(section.note),
            goingWell: stringField(section.goingWell),
            worries: stringField(section.worries),
            actions: stringField(section.actions),
          },
        ];
      })
    : [];
  const targets: CareTarget[] = Array.isArray(record.targets)
    ? record.targets.flatMap((entry): CareTarget[] => {
        if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return [];
        const target = entry as Record<string, unknown>;
        const status: CareTarget["status"] =
          target.status === "behind" || target.status === "not_started" || target.status === "on_track"
            ? target.status
            : "not_started";
        return [
          {
            target: stringField(target.target),
            measure: stringField(target.measure),
            status,
          },
        ];
      })
    : [];
  return { kind: "care", sections, targets };
}

function parsePlacement(value: unknown): PlacementDocument {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { kind: "placement", purpose: "", matchingNotes: "", reviewNotes: "" };
  }
  const record = value as Record<string, unknown>;
  return {
    kind: "placement",
    purpose: stringField(record.purpose),
    matchingNotes: stringField(record.matchingNotes),
    reviewNotes: stringField(record.reviewNotes),
  };
}

function parseRisk(value: unknown): RiskDocument {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { kind: "risk", risks: [], missingSteps: [], changeSummary: "" };
  }
  const record = value as Record<string, unknown>;
  const risks = Array.isArray(record.risks)
    ? record.risks.flatMap((entry) => {
        if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return [];
        const risk = entry as Record<string, unknown>;
        return [
          {
            title: stringField(risk.title),
            likelihood: level(risk.likelihood),
            impact: level(risk.impact),
            rating: level(risk.rating),
            controls: stringField(risk.controls),
            owner: stringField(risk.owner),
            reviewCadence: stringField(risk.reviewCadence),
          },
        ];
      })
    : [];
  const missingSteps = Array.isArray(record.missingSteps)
    ? record.missingSteps.flatMap((entry) => {
        if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return [];
        const step = entry as Record<string, unknown>;
        return [{ step: stringField(step.step), timing: stringField(step.timing) }];
      })
    : [];
  return {
    kind: "risk",
    risks,
    missingSteps,
    changeSummary: stringField(record.changeSummary),
  };
}

function level(value: unknown): "low" | "medium" | "high" {
  if (value === "low" || value === "medium" || value === "high") return value;
  return "medium";
}

function stringField(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function assertCareAccess(context: RequestContext) {
  if (!careRoles.has(context.role)) throw new AccessDeniedError();
}
