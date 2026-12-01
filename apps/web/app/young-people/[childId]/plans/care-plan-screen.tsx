import { Button } from "../../../../components/button";
import { Card } from "../../../../components/card";
import { EmptyState } from "../../../../components/empty-state";
import { PageHeader } from "../../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../../components/status-chip";
import type { YoungPersonRow } from "../../young-people-screen";
import { PersonTabs } from "../person-tabs";

export type CareSectionRow = {
  id: string;
  title: string;
  status: "done" | "review" | "update";
  note: string;
  goingWell: string;
  worries: string;
  actions: string;
};

export type CareTargetRow = {
  target: string;
  measure: string;
  status: "on_track" | "behind" | "not_started";
};

export type PlanVersionRow = {
  id: string;
  type: string;
  version: number;
  reviewDue: string | null;
  createdAt: string;
  reviewLabel: string;
  reviewTone: StatusTone;
};

export type CarePlanView = {
  person: YoungPersonRow;
  careVersion: number | null;
  careReviewDue: string | null;
  careReviewLabel: string;
  careReviewTone: StatusTone;
  sections: readonly CareSectionRow[];
  targets: readonly CareTargetRow[];
  placementPurpose: string;
  placementMatching: string;
  placementReview: string;
  versions: readonly PlanVersionRow[];
};

export function CarePlanScreen({
  summary,
  view,
  sectionId,
  loadError,
}: {
  summary: string;
  view: CarePlanView | null;
  sectionId: string;
  loadError: string | null;
}) {
  const title = view?.person.preferredName ?? "Care and placement plan";
  const selected =
    view?.sections.find((section) => section.id === sectionId) ?? view?.sections[0] ?? null;

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow={view?.person.preferredName ?? "Young people"}
        title="Care and placement plan"
        description={planDescription(view, summary)}
        actions={
          <form action="/sign-out" method="post">
            <Button type="submit">Sign out</Button>
          </form>
        }
      />

      {view ? <PersonTabs childId={view.person.id} active="plans" /> : null}

      {loadError ? (
        <Card title="Care and placement plan">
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
              <StatusChip tone={view.careReviewTone}>{view.careReviewLabel}</StatusChip>
              {view.careVersion !== null ? (
                <StatusChip tone="neutral">Care plan v{view.careVersion}</StatusChip>
              ) : null}
            </div>
          </Card>

          {view.sections.length === 0 && !view.placementPurpose ? (
            <EmptyState icon={null} title="No care or placement plan yet">
              Plans appear here when a version is recorded for this young person.
            </EmptyState>
          ) : (
            <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,260px)_minmax(0,1fr)_minmax(0,280px)]">
              <Card title="Sections">
                {view.sections.length === 0 ? (
                  <p className="m-0 text-ink-slate">No care plan sections yet.</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col gap-0 p-0">
                    {view.sections.map((section) => {
                      const href = `/young-people/${view.person.id}/plans?section=${encodeURIComponent(section.id)}`;
                      const on = selected?.id === section.id;
                      return (
                        <li
                          key={section.id}
                          className="flex items-center gap-3 border-b border-[var(--glass-card-border)] py-2.5 last:border-b-0"
                        >
                          <a href={href} className={`min-w-0 flex-1 no-underline ${on ? "font-bold" : "font-semibold"}`}>
                            <span className="block text-ink-deep">{section.title}</span>
                            <span className="block text-[length:var(--text-small)] text-ink-slate">
                              {section.note || "No note"}
                            </span>
                          </a>
                          <StatusChip tone={sectionTone(section.status)}>{sectionLabel(section.status)}</StatusChip>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>

              <div className="flex min-w-0 flex-col gap-[18px]">
                {selected ? (
                  <Card title={selected.title}>
                    <dl className="m-0 grid gap-3">
                      <Detail label="What is going well" value={selected.goingWell || "Not recorded"} />
                      <Detail label="What we are worried about" value={selected.worries || "Not recorded"} />
                      <Detail label="What we will do" value={selected.actions || "Not recorded"} />
                    </dl>
                  </Card>
                ) : null}

                {view.targets.length > 0 ? (
                  <Card title="Targets">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-[length:var(--text-small)]">
                        <thead>
                          <tr>
                            <th className="border-b border-[var(--glass-card-border)] px-3 py-2 text-left text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                              Target
                            </th>
                            <th className="border-b border-[var(--glass-card-border)] px-3 py-2 text-left text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                              Measure
                            </th>
                            <th className="border-b border-[var(--glass-card-border)] px-3 py-2 text-left text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
                              Status
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {view.targets.map((target) => (
                            <tr key={`${target.target}-${target.measure}`}>
                              <td className="border-b border-[var(--glass-card-border)] px-3 py-2.5 font-semibold">
                                {target.target}
                              </td>
                              <td className="border-b border-[var(--glass-card-border)] px-3 py-2.5">{target.measure}</td>
                              <td className="border-b border-[var(--glass-card-border)] px-3 py-2.5">
                                <StatusChip tone={targetTone(target.status)}>{targetLabel(target.status)}</StatusChip>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                ) : null}

                {view.placementPurpose ? (
                  <Card title="Placement plan">
                    <dl className="m-0 grid gap-3">
                      <Detail label="Purpose" value={view.placementPurpose} />
                      <Detail label="Matching notes" value={view.placementMatching || "Not recorded"} />
                      <Detail label="Review notes" value={view.placementReview || "Not recorded"} />
                    </dl>
                  </Card>
                ) : null}
              </div>

              <Card title="Versions">
                {view.versions.length === 0 ? (
                  <p className="m-0 text-ink-slate">No versions yet.</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {view.versions.map((version) => (
                      <li
                        key={version.id}
                        className="flex items-center gap-3 border-b border-[var(--glass-card-border)] py-2.5 last:border-b-0"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="m-0 font-semibold">
                            {labelType(version.type)} v{version.version}
                            {isLatestOfType(view.versions, version) ? " · current" : ""}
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
                )}
              </Card>
            </div>
          )}
        </>
      ) : null}
    </main>
  );
}

function planDescription(view: CarePlanView | null, summary: string): string {
  if (!view || view.careVersion === null) return summary;
  const due = view.careReviewDue ? ` · next review ${formatDate(view.careReviewDue)}` : "";
  return `Version ${view.careVersion} · ${view.careReviewLabel.toLowerCase()}${due}`;
}

function isLatestOfType(versions: readonly PlanVersionRow[], version: PlanVersionRow): boolean {
  return versions.find((entry) => entry.type === version.type)?.id === version.id;
}

function sectionTone(status: CareSectionRow["status"]): StatusTone {
  if (status === "done") return "green";
  if (status === "review") return "amber";
  return "amber";
}

function sectionLabel(status: CareSectionRow["status"]): string {
  if (status === "done") return "Done";
  if (status === "review") return "Review";
  return "Update";
}

function targetTone(status: CareTargetRow["status"]): StatusTone {
  if (status === "on_track") return "green";
  if (status === "behind") return "amber";
  return "neutral";
}

function targetLabel(status: CareTargetRow["status"]): string {
  if (status === "on_track") return "On track";
  if (status === "behind") return "Behind";
  return "Not started";
}

function labelType(type: string): string {
  if (type === "care") return "Care";
  if (type === "placement") return "Placement";
  return type.replaceAll("_", " ");
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">{label}</dt>
      <dd className="m-0 whitespace-pre-wrap font-semibold">{value}</dd>
    </div>
  );
}

function formatDate(value: string): string {
  const date = new Date(value.length === 10 ? `${value}T00:00:00.000Z` : value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
