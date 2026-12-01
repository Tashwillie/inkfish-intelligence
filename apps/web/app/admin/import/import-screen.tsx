import Link from "next/link";
import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { EmptyState } from "../../../components/empty-state";
import { KeyFigures } from "../../../components/key-figures";
import { ListRow } from "../../../components/list-row";
import { PageHeader } from "../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../components/status-chip";

export type ImportReport = {
  accepted: number;
  rejected: number;
  rows: readonly { line: number; ok: boolean; message: string }[];
  summary: string;
};

export type ImportSummary = {
  id: string;
  type: string;
  status: string;
  fileName: string | null;
  report: ImportReport;
  createdAt: string;
  confirmedAt: string | null;
};

export type ImportDetail = ImportSummary & {
  stagedCount: number;
  canConfirm: boolean;
  confirmBlockedReason: string | null;
};

const typeLabels: Record<string, string> = {
  staff: "Staff",
  training: "Training",
  children: "Children",
  historic_records: "Historic records",
};

const templates: Record<string, string> = {
  staff:
    "email,first_name,last_name,role,home,start_date,leave_date,dbs_issue_date,dbs_update_service,qualifications,external_id",
  training: "email,type,status,due_by,achieved_at",
  children:
    "preferred_name,legal_name,dob,home,legal_status,admitted_at,authority,pseudonymous_id",
  historic_records: "child,home,occurred_at,what_happened,standards,type",
};

export function ImportScreen({
  summary,
  imports,
  detail,
  flash,
  error,
  createImportAction,
  confirmImportAction,
}: {
  summary: string;
  imports: readonly ImportSummary[];
  detail: ImportDetail | null;
  flash: string | null;
  error: string | null;
  createImportAction: (formData: FormData) => Promise<void>;
  confirmImportAction: (formData: FormData) => Promise<void>;
}) {
  const pending = imports.filter((row) => row.status === "validated" || row.status === "invalid").length;
  const done = imports.filter((row) => row.status === "confirmed").length;

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Settings"
        title="Data import"
        description={summary}
        actions={
          <Link
            href="/admin/users"
            className="inline-flex min-h-10 items-center justify-center rounded-flat border border-[var(--glass-btn-border)] bg-[var(--glass-btn)] px-4 text-[length:var(--text-small)] font-semibold"
          >
            Users and roles
          </Link>
        }
      />

      {flash ? (
        <p className="m-0 rounded-flat border border-status-green-fg/20 bg-status-green-bg px-4 py-3 text-[length:var(--text-small)] font-semibold text-status-green-fg">
          {flash}
        </p>
      ) : null}
      {error ? (
        <p className="m-0 rounded-flat border border-status-red-fg/20 bg-status-red-bg px-4 py-3 text-[length:var(--text-small)] font-semibold text-status-red-fg">
          {error}
        </p>
      ) : null}

      <nav className="flex flex-wrap gap-2" aria-label="Steps">
        <span className="inline-flex min-h-9 items-center rounded-flat border border-status-green-fg/20 bg-status-green-bg px-3 text-[length:var(--text-small)] font-semibold text-status-green-fg">
          1 Upload
        </span>
        <span className="inline-flex min-h-9 items-center rounded-flat border border-[var(--glass-btn-border)] bg-ink-deep px-3 text-[length:var(--text-small)] font-semibold text-white">
          2 Check
        </span>
        <span className="inline-flex min-h-9 items-center rounded-flat border border-[var(--glass-btn-border)] bg-[var(--glass-btn)] px-3 text-[length:var(--text-small)] font-semibold">
          3 Approve and import
        </span>
      </nav>

      <KeyFigures
        figures={[
          {
            label: "Batches",
            value: String(imports.length),
            note: imports.length === 1 ? "1 import" : `${imports.length} imports`,
          },
          {
            label: "Awaiting confirm",
            value: String(pending),
            note: "Validated or invalid",
            tone: pending > 0 ? "amber" : "green",
          },
          {
            label: "Confirmed",
            value: String(done),
            note: "Written to live records",
            tone: "green",
          },
          {
            label: "AI mapping",
            value: "Off",
            note: "Fixed CSV headers only",
          },
        ]}
      />

      <div className="grid gap-[18px] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card title="Upload CSV">
          <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
            Paste a CSV with the required header. Rows are checked first; nothing is written until you
            confirm a fully valid batch.
          </p>
          <form action={createImportAction} className="mt-3 flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
              Import type
              <select
                name="type"
                required
                defaultValue="staff"
                className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
              >
                <option value="staff">Staff</option>
                <option value="training">Training</option>
                <option value="children">Children</option>
                <option value="historic_records">Historic records</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
              File name (optional)
              <input
                name="fileName"
                type="text"
                placeholder="staff_export.csv"
                className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
              CSV text
              <textarea
                name="csv"
                rows={8}
                required
                placeholder={`${templates.staff}\npat.ellison@example.test,Pat,Ellison,residential_support_worker,Example House,2024-01-15,,,y,L3,`}
                className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-mono text-[length:var(--text-small)] font-normal"
              />
            </label>
            <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
              Fixed CSV headers only (no AI mapping). Children and historic records need a registered
              manager or responsible individual. New staff emails need a tenant admin or responsible
              individual (or invite the person first).
            </p>
            <Button type="submit" variant="primary">
              Check CSV
            </Button>
          </form>
        </Card>

        <div className="flex flex-col gap-[18px]">
          <Card title="Checks" flush>
            {detail ? (
              <>
                <ListRow
                  title={typeLabels[detail.type] ?? detail.type}
                  detail={detail.fileName ?? detail.report.summary}
                >
                  <StatusChip tone={statusTone(detail.status)}>{statusLabel(detail.status)}</StatusChip>
                </ListRow>
                <ListRow title="Accepted" detail={`${detail.report.accepted} row(s)`}>
                  <StatusChip tone={detail.report.accepted > 0 ? "green" : "neutral"}>Ready</StatusChip>
                </ListRow>
                <ListRow title="Rejected" detail={`${detail.report.rejected} row(s)`}>
                  <StatusChip tone={detail.report.rejected > 0 ? "amber" : "green"}>
                    {detail.report.rejected > 0 ? "Review" : "Pass"}
                  </StatusChip>
                </ListRow>
                <ListRow title="Staged" detail={`${detail.stagedCount} row(s) held until confirm`}>
                  <StatusChip tone="neutral">Held</StatusChip>
                </ListRow>
                <div className="px-[18px] py-3">
                  <ul className="m-0 max-h-48 list-none overflow-y-auto p-0 text-[length:var(--text-small)]">
                    {detail.report.rows.map((row) => (
                      <li key={`${row.line}-${row.message}`} className="m-0 border-b border-[var(--hairline-row)] py-1 last:border-b-0">
                        Line {row.line}: {row.ok ? "ok" : "failed"} — {row.message}
                      </li>
                    ))}
                  </ul>
                  {detail.canConfirm ? (
                    <form action={confirmImportAction} className="mt-3">
                      <input type="hidden" name="importId" value={detail.id} />
                      <Button type="submit" variant="primary">
                        Approve and import
                      </Button>
                    </form>
                  ) : (
                    <p className="mt-3 mb-0 text-[length:var(--text-small)] text-ink-slate">
                      {detail.confirmBlockedReason ?? "This batch cannot be confirmed yet."}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="px-[18px] py-4">
                <EmptyState icon={null} title="No batch selected">
                  Upload a CSV or open a previous import to see the validation report.
                </EmptyState>
              </div>
            )}
          </Card>

          <Card title="Previous imports" flush>
            {imports.length === 0 ? (
              <div className="px-[18px] py-4">
                <EmptyState icon={null} title="No imports yet">
                  Checked batches will appear here until you confirm them.
                </EmptyState>
              </div>
            ) : (
              imports.map((row) => (
                <ListRow
                  key={row.id}
                  title={`${typeLabels[row.type] ?? row.type}${row.fileName ? ` · ${row.fileName}` : ""}`}
                  detail={`${row.report.accepted} accepted · ${formatWhen(row.createdAt)}`}
                >
                  <Link
                    href={`/admin/import?importId=${row.id}`}
                    className="text-[length:var(--text-small)] font-semibold"
                  >
                    <StatusChip tone={statusTone(row.status)}>{statusLabel(row.status)}</StatusChip>
                  </Link>
                </ListRow>
              ))
            )}
          </Card>
        </div>
      </div>
    </main>
  );
}

function statusTone(status: string): StatusTone {
  if (status === "confirmed") return "green";
  if (status === "validated") return "amber";
  if (status === "invalid") return "red";
  return "neutral";
}

function statusLabel(status: string): string {
  if (status === "confirmed") return "Done";
  if (status === "validated") return "Ready";
  if (status === "invalid") return "Invalid";
  if (status === "cancelled") return "Cancelled";
  return status;
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
