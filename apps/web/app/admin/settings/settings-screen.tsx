import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { DataTable } from "../../../components/data-table";
import { EmptyState } from "../../../components/empty-state";
import { Field } from "../../../components/field";
import { PageHeader } from "../../../components/page-header";
import { StatusChip } from "../../../components/status-chip";

export interface ThresholdItem {
  code: string;
  label: string;
  valueInt: number;
  unit: string;
}

export interface OverdueItem {
  kind: string;
  label: string;
  dueOn: string;
  status: "overdue" | "due_soon";
  regulationReference: string;
  sourceId: string;
}

export function SettingsScreen({
  summary,
  thresholds,
  overdue,
  loadError,
  formError,
  saveThresholdAction,
  aiEnabled = true,
  saveAiAction,
}: {
  summary: string;
  thresholds: readonly ThresholdItem[];
  overdue: readonly OverdueItem[];
  loadError: string | null;
  formError: string | null;
  saveThresholdAction: (formData: FormData) => void | Promise<void>;
  aiEnabled?: boolean;
  saveAiAction?: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Admin" title="Settings" description={summary} />
      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {loadError}
        </p>
      ) : null}
      {formError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {formError}
        </p>
      ) : null}

      <Card title="Overdue and due soon">
        {overdue.length === 0 ? (
          <EmptyState icon={null} title="Nothing due">
            Supervision, training, plan reviews and open actions due within 30 days show up here.
          </EmptyState>
        ) : (
          <DataTable
            label="Overdue and due soon"
            rowKey={(row) => row.sourceId}
            rows={overdue}
            columns={[
              { header: "Item", cell: (row) => row.label },
              {
                header: "Status",
                cell: (row) => (
                  <StatusChip tone={row.status === "overdue" ? "red" : "amber"}>
                    {row.status === "overdue" ? "Overdue" : "Due soon"}
                  </StatusChip>
                ),
              },
              { header: "Date", cell: (row) => row.dueOn },
              { header: "Regulation", cell: (row) => row.regulationReference },
            ]}
          />
        )}
      </Card>

      <Card title="Inkfish AI">
        <p className="m-0 text-ink-slate">
          Drafts are {aiEnabled ? "on" : "off"}. Bedrock is not used. Retention periods are not legally signed off.
        </p>
        {saveAiAction ? (
          <form action={saveAiAction} className="mt-3">
            <input type="hidden" name="aiEnabled" value={aiEnabled ? "false" : "true"} />
            <Button type="submit">{aiEnabled ? "Turn drafts off" : "Turn drafts on"}</Button>
          </form>
        ) : null}
      </Card>

      <Card title="Compliance thresholds">
        <p className="m-0 text-ink-slate">
          Changes apply from the next nightly run. These numbers are yours to set. They are not a
          verified legal limit. Reg 44 and Reg 45 visits are tracked once those records exist.
        </p>
        {thresholds.length === 0 ? (
          <p className="m-0 text-ink-slate">Thresholds could not be loaded.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-4 p-0">
            {thresholds.map((item) => (
              <li key={item.code}>
                <form action={saveThresholdAction} className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="code" value={item.code} />
                  <Field
                    label={`${item.label} (${item.unit})`}
                    name="valueInt"
                    type="number"
                    min={1}
                    max={365}
                    required
                    defaultValue={item.valueInt}
                  />
                  <Button type="submit">Save</Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </main>
  );
}
