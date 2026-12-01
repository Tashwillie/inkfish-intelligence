import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { DataTable } from "../../../components/data-table";
import { EmptyState } from "../../../components/empty-state";
import { Field } from "../../../components/field";
import { Notice } from "../../../components/notice";
import { PageHeader } from "../../../components/page-header";
import { StatusChip } from "../../../components/status-chip";

export interface Reg44Recommendation {
  id: string;
  body: string;
  standardCode: string;
  dueOn: string;
  status: "open" | "in_progress" | "closed";
  actionId: string | null;
}

export interface Reg44Visit {
  id: string;
  visitedOn: string;
  visitorName: string;
  visitType: "announced" | "unannounced";
  childrenSpokenTo: number;
  childrenLivingThere: number;
  reportReceivedOn: string | null;
  sentToOfstedOn: string | null;
  recommendations: readonly Reg44Recommendation[];
}

export interface HomeOption {
  id: string;
  name: string;
}

export function Reg44Screen({
  summary,
  visits,
  homes,
  loadError,
  formError,
  logVisitAction,
  addRecommendationAction,
}: {
  summary: string;
  visits: readonly Reg44Visit[];
  homes: readonly HomeOption[];
  loadError: string | null;
  formError: string | null;
  logVisitAction: (formData: FormData) => void | Promise<void>;
  addRecommendationAction: (formData: FormData) => void | Promise<void>;
}) {
  const openRecommendations = visits.flatMap((visit) =>
    visit.recommendations.filter((item) => item.status !== "closed").map((item) => ({ ...item, visitedOn: visit.visitedOn })),
  );
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Quality" title="Reg 44 visits" description={summary} />
      {loadError ? <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">{loadError}</p> : null}
      {formError ? <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">{formError}</p> : null}
      <Notice tone="neutral">
        You record the visit. The independent person does not sign in, and there is no visitor account.
      </Notice>
      <Card title="Visits">
        {visits.length === 0 ? (
          <EmptyState icon={null} title="No visits yet">
            Log the month’s independent visit when it has happened.
          </EmptyState>
        ) : (
          <DataTable
            label="Reg 44 visits"
            rowKey={(row) => row.id}
            rows={visits}
            columns={[
              { header: "Date", cell: (row) => row.visitedOn },
              { header: "Visitor", cell: (row) => row.visitorName },
              { header: "Type", cell: (row) => (row.visitType === "announced" ? "Announced" : "Unannounced") },
              {
                header: "Children spoken to",
                cell: (row) => `${row.childrenSpokenTo} of ${row.childrenLivingThere}`,
              },
              { header: "Report", cell: (row) => row.reportReceivedOn ?? "Not received" },
              { header: "Sent to Ofsted", cell: (row) => row.sentToOfstedOn ?? "Not sent" },
            ]}
          />
        )}
      </Card>
      <Card title="Open recommendations">
        {openRecommendations.length === 0 ? (
          <p className="m-0 text-ink-slate">No open recommendations. Each one becomes an action.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {openRecommendations.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-2">
                <StatusChip tone={item.status === "open" ? "red" : "amber"}>
                  {item.status === "open" ? "Open" : "In progress"}
                </StatusChip>
                <span>{item.body}</span>
                <span className="text-ink-slate">{item.standardCode}</span>
                <span className="text-ink-slate">Due {item.dueOn}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Log a visit">
        <form action={logVisitAction} className="grid gap-3 min-[901px]:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Home
            <select name="homeId" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal">
              <option value="">Choose</option>
              {homes.map((home) => (
                <option key={home.id} value={home.id}>{home.name}</option>
              ))}
            </select>
          </label>
          <Field label="Visit date" name="visitedOn" type="date" required />
          <Field label="Visitor name" name="visitorName" required />
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Type
            <select name="visitType" className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal">
              <option value="unannounced">Unannounced</option>
              <option value="announced">Announced</option>
            </select>
          </label>
          <Field label="Children living there" name="childrenLivingThere" type="number" min={0} required defaultValue={0} />
          <Field label="Children spoken to" name="childrenSpokenTo" type="number" min={0} required defaultValue={0} />
          <Field label="Report received" name="reportReceivedOn" type="date" />
          <Field label="Sent to Ofsted" name="sentToOfstedOn" type="date" />
          <div className="flex items-end">
            <Button type="submit" variant="primary">Log visit</Button>
          </div>
        </form>
      </Card>
      <Card title="Add a recommendation">
        <form action={addRecommendationAction} className="grid gap-3 min-[901px]:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Visit
            <select name="visitId" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal">
              <option value="">Choose</option>
              {visits.map((visit) => (
                <option key={visit.id} value={visit.id}>{visit.visitedOn} · {visit.visitorName}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Standard
            <select name="standardCode" className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal">
              {["QS1", "QS2", "QS3", "QS4", "QS5", "QS6", "QS7", "QS8", "QS9"].map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
          </label>
          <Field label="Recommendation" name="body" required />
          <Field label="Due" name="dueOn" type="date" required />
          <div className="flex items-end">
            <Button type="submit">Create action</Button>
          </div>
        </form>
      </Card>
    </main>
  );
}
