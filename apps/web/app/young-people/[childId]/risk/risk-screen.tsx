import { Button } from "../../../../components/button";
import { Card } from "../../../../components/card";
import { EmptyState } from "../../../../components/empty-state";
import { PageHeader } from "../../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../../components/status-chip";
import type { YoungPersonRow } from "../../young-people-screen";
import { PersonTabs } from "../person-tabs";
import type { PlanVersionRow } from "../plans/care-plan-screen";

export type RiskRow = {
  title: string;
  likelihood: string;
  impact: string;
  rating: "low" | "medium" | "high";
  controls: string;
  owner: string;
  reviewCadence: string;
};

export type MissingStepRow = {
  step: string;
  timing: string;
};

export type RiskView = {
  person: YoungPersonRow;
  version: number | null;
  reviewDue: string | null;
  reviewLabel: string;
  reviewTone: StatusTone;
  changeSummary: string;
  risks: readonly RiskRow[];
  missingSteps: readonly MissingStepRow[];
  versions: readonly PlanVersionRow[];
};

export function RiskScreen({
  summary,
  view,
  loadError,
}: {
  summary: string;
  view: RiskView | null;
  loadError: string | null;
}) {
  const title = view?.person.preferredName ?? "Risk assessment";

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow={view?.person.preferredName ?? "Young people"}
        title="Risk assessment"
        description={riskDescription(view, summary)}
        actions={
          <form action="/sign-out" method="post">
            <Button type="submit">Sign out</Button>
          </form>
        }
      />

      {view ? <PersonTabs childId={view.person.id} active="risk" /> : null}

      {loadError ? (
        <Card title="Risk assessment">
          <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
            {loadError}
          </p>
        </Card>
      ) : view ? (
        <>
          <Card title={title}>
            <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
              Age {view.person.ageYears ?? "not recorded"} · {view.person.homeName} ·{" "}
              {view.person.authorityName ?? "Authority not recorded"} · {view.person.legalStatus}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <StatusChip tone={view.reviewTone}>{view.reviewLabel}</StatusChip>
              {view.version !== null ? <StatusChip tone="neutral">Risk v{view.version}</StatusChip> : null}
            </div>
          </Card>

          {view.risks.length === 0 ? (
            <EmptyState icon={null} title="No risk assessment yet">
              A risk register appears here when a version is recorded for this young person.
            </EmptyState>
          ) : (
            <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-[18px]">
                <Card title="Risk register">
                  <p className="m-0 mb-3 text-[length:var(--text-small)] text-ink-slate">
                    {view.risks.length} {view.risks.length === 1 ? "risk" : "risks"}
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[length:var(--text-small)]">
                      <thead>
                        <tr>
                          {["Risk", "Likelihood", "Impact", "Rating", "Controls in place", "Owner", "Review"].map(
                            (heading) => (
                              <th
                                key={heading}
                                className="border-b border-[var(--glass-card-border)] px-3 py-2 text-left text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase"
                              >
                                {heading}
                              </th>
                            ),
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {view.risks.map((risk) => (
                          <tr key={risk.title}>
                            <td className="border-b border-[var(--glass-card-border)] px-3 py-2.5 font-semibold">
                              {risk.title}
                            </td>
                            <td className="border-b border-[var(--glass-card-border)] px-3 py-2.5">
                              {labelLevel(risk.likelihood)}
                            </td>
                            <td className="border-b border-[var(--glass-card-border)] px-3 py-2.5">
                              {labelLevel(risk.impact)}
                            </td>
                            <td className="border-b border-[var(--glass-card-border)] px-3 py-2.5">
                              <StatusChip tone={ratingTone(risk.rating)}>{labelLevel(risk.rating)}</StatusChip>
                            </td>
                            <td className="border-b border-[var(--glass-card-border)] px-3 py-2.5">{risk.controls}</td>
                            <td className="border-b border-[var(--glass-card-border)] px-3 py-2.5">{risk.owner}</td>
                            <td className="border-b border-[var(--glass-card-border)] px-3 py-2.5">
                              {risk.reviewCadence}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                {view.changeSummary ? (
                  <Card title={`What changed in version ${view.version ?? ""}`.trim()}>
                    <p className="m-0 whitespace-pre-wrap font-semibold">{view.changeSummary}</p>
                  </Card>
                ) : null}
              </div>

              <div className="flex min-w-0 flex-col gap-[18px]">
                {view.missingSteps.length > 0 ? (
                  <Card title={`If ${view.person.preferredName} goes missing`}>
                    <ul className="m-0 flex list-none flex-col p-0">
                      {view.missingSteps.map((step, index) => (
                        <li
                          key={`${step.step}-${index}`}
                          className="flex items-center gap-3 border-b border-[var(--glass-card-border)] py-2.5 last:border-b-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="m-0 font-semibold">
                              {index + 1} {step.step}
                            </p>
                            <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{step.timing}</p>
                          </div>
                          <StatusChip tone="neutral">Step</StatusChip>
                        </li>
                      ))}
                    </ul>
                  </Card>
                ) : null}

                <Card title="Versions">
                  <ul className="m-0 flex list-none flex-col p-0">
                    {view.versions.map((version, index) => (
                      <li
                        key={version.id}
                        className="flex items-center gap-3 border-b border-[var(--glass-card-border)] py-2.5 last:border-b-0"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="m-0 font-semibold">
                            v{version.version}
                            {index === 0 ? " · current" : ""}
                          </p>
                          <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
                            {formatDate(version.createdAt)}
                            {version.reviewDue ? ` · review ${formatDate(version.reviewDue)}` : ""}
                          </p>
                        </div>
                        <StatusChip tone={version.reviewTone}>{version.reviewLabel}</StatusChip>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
          )}
        </>
      ) : null}
    </main>
  );
}

function riskDescription(view: RiskView | null, summary: string): string {
  if (!view || view.version === null) return summary;
  const due = view.reviewDue ? ` · next review ${formatDate(view.reviewDue)}` : "";
  return `Version ${view.version} · ${view.reviewLabel.toLowerCase()}${due}`;
}

function ratingTone(rating: RiskRow["rating"]): StatusTone {
  if (rating === "high") return "red";
  if (rating === "medium") return "amber";
  return "green";
}

function labelLevel(value: string): string {
  if (value === "high") return "High";
  if (value === "medium") return "Medium";
  if (value === "low") return "Low";
  return value;
}

function formatDate(value: string): string {
  const date = new Date(value.length === 10 ? `${value}T00:00:00.000Z` : value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
