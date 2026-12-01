import Link from "next/link";
import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { DataTable } from "../../../components/data-table";
import { EmptyState } from "../../../components/empty-state";
import { Field } from "../../../components/field";
import { KeyFigures } from "../../../components/key-figures";
import { Notice } from "../../../components/notice";
import { PageHeader } from "../../../components/page-header";
import { ProgressBar } from "../../../components/progress-bar";
import { StatusChip, type StatusTone } from "../../../components/status-chip";

export type MatrixCell = {
  courseId: string;
  status: string;
  label: string;
  tone: StatusTone;
};

export type MatrixColumn = { courseId: string; title: string; category: string };

export type MatrixRow = {
  staffId: string;
  name: string;
  roleLabel: string;
  cells: MatrixCell[];
};

export type MatrixQualification = {
  id: string;
  staffId: string;
  staffName: string;
  type: string;
  status: string;
  dueBy: string | null;
  achievedAt: string | null;
  hasEvidence: boolean;
  label: string;
  tone: StatusTone;
};

export type MatrixTimescale = {
  type: "L3" | "L5";
  withinMonths: number;
  regulationCode: string;
  title: string;
  verified: boolean;
};

export type TrainingMatrixData = {
  figures: {
    inDatePercent: number;
    expiringWithin30: number;
    overdue: number;
    coursesAssigned: number;
  };
  columns: MatrixColumn[];
  rows: MatrixRow[];
  byCourse: { courseId: string; title: string; requiredFor: string; inDatePercent: number }[];
  expiring: { staffName: string; item: string; label: string; dueOn: string | null }[];
  qualifications: MatrixQualification[];
  timescales: MatrixTimescale[];
  staffOptions: { id: string; name: string }[];
};

export type HomeOption = { id: string; name: string };

export function MatrixScreen({
  summary,
  matrix,
  homes,
  homeId,
  loadError,
  formError,
  recordQualificationAction,
  uploadEvidenceAction,
  updateTimescaleAction,
}: {
  summary: string;
  matrix: TrainingMatrixData | null;
  homes: readonly HomeOption[];
  homeId: string | null;
  loadError: string | null;
  formError: string | null;
  recordQualificationAction: (formData: FormData) => void | Promise<void>;
  uploadEvidenceAction: (formData: FormData) => void | Promise<void>;
  updateTimescaleAction: (formData: FormData) => void | Promise<void>;
}) {
  const figures = matrix?.figures ?? {
    inDatePercent: 0,
    expiringWithin30: 0,
    overdue: 0,
    coursesAssigned: 0,
  };
  const level3 = matrix?.timescales.find((item) => item.type === "L3");
  const level5 = matrix?.timescales.find((item) => item.type === "L5");

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Learning"
        title="Training matrix"
        description={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/learning/courses" variant="primary">
              Courses catalogue
            </Button>
            <Button href="/learning">My learning</Button>
          </div>
        }
      />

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

      <Notice tone="amber">
        Level 3 is due within {level3?.withinMonths ?? 24} months of starting a care role
        (Regulation 32). Level 5 is due within {level5?.withinMonths ?? 36} months for registered
        managers (Regulation 28). These timescales are not yet verified.
      </Notice>

      <KeyFigures
        figures={[
          {
            label: "Overall in date",
            value: `${figures.inDatePercent}%`,
            note: "Of required training",
            tone: figures.inDatePercent === 100 ? "green" : "amber",
          },
          {
            label: "Expiring in 30 days",
            value: String(figures.expiringWithin30),
            note: "Amber before they lapse",
            tone: figures.expiringWithin30 > 0 ? "amber" : "green",
          },
          {
            label: "Overdue",
            value: String(figures.overdue),
            note: figures.overdue > 0 ? "Expired or past the due date" : "None",
            tone: figures.overdue > 0 ? "red" : "green",
          },
          {
            label: "Courses assigned",
            value: String(figures.coursesAssigned),
            note: "People in post",
            tone: "neutral",
          },
        ]}
      />

      <Card title="Home">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Home
            <select
              name="homeId"
              defaultValue={homeId ?? ""}
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="">All homes</option>
              {homes.map((home) => (
                <option key={home.id} value={home.id}>
                  {home.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit">Apply</Button>
        </form>
      </Card>

      <nav
        aria-label="Sections"
        className="flex flex-wrap gap-6 border-b border-[var(--hairline-strong)]"
      >
        <a
          className="-mb-px border-b-2 border-ink-orange py-2.5 font-semibold text-ink-deep no-underline"
          href="#matrix"
        >
          Matrix
        </a>
        <a
          className="-mb-px border-b-2 border-transparent py-2.5 font-semibold text-ink-slate no-underline"
          href="#by-course"
        >
          By course
        </a>
        <a
          className="-mb-px border-b-2 border-transparent py-2.5 font-semibold text-ink-slate no-underline"
          href="#expiring"
        >
          Expiring
        </a>
        <a
          className="-mb-px border-b-2 border-transparent py-2.5 font-semibold text-ink-slate no-underline"
          href="#qualifications"
        >
          Qualifications
        </a>
      </nav>

      <Card
        id="matrix"
        title="Matrix"
        actions={
          <span className="text-[length:var(--text-small)] text-ink-slate">
            {matrix?.rows.length ?? 0} staff
          </span>
        }
      >
        {!matrix || matrix.rows.length === 0 || matrix.columns.length === 0 ? (
          <EmptyState icon={null} title="No training to show">
            Add courses to the catalogue, or record a qualification, and the matrix fills in from
            live records.
          </EmptyState>
        ) : (
          <>
            <DataTable
              label="Training matrix"
              rowKey={(row) => row.staffId}
              rows={matrix.rows}
              columns={[
                {
                  header: "Staff",
                  cell: (row) => (
                    <span className="font-semibold">
                      {row.name} · {row.roleLabel}
                    </span>
                  ),
                },
                ...uniqueColumnHeaders(matrix.columns).map((column) => ({
                  header: column.header,
                  cell: (row: MatrixRow) => {
                    const cell = row.cells.find((item) => item.courseId === column.courseId);
                    return (
                      <StatusChip tone={cell?.tone ?? "neutral"}>
                        {cell?.label ?? "Not required"}
                      </StatusChip>
                    );
                  },
                })),
              ]}
            />
            <p className="m-0 flex flex-wrap gap-4 text-[length:var(--text-small)] text-ink-slate">
              <span>Key:</span>
              <span>In date</span>
              <span>Due soon or in progress</span>
              <span>Overdue or expired</span>
              <span>Not required</span>
            </p>
          </>
        )}
      </Card>

      <div className="grid gap-[18px] min-[901px]:grid-cols-2">
        <Card id="by-course" title="By course">
          {!matrix || matrix.byCourse.length === 0 ? (
            <p className="m-0 text-ink-slate">No required courses for this home.</p>
          ) : (
            <DataTable
              label="Training by course"
              rowKey={(row) => row.courseId}
              rows={matrix.byCourse}
              columns={[
                { header: "Course", cell: (row) => row.title },
                { header: "Required for", cell: (row) => row.requiredFor },
                {
                  header: "In date",
                  cell: (row) => (
                    <ProgressBar label={`${row.title} in date`} value={row.inDatePercent} />
                  ),
                },
              ]}
            />
          )}
        </Card>
        <Card id="expiring" title="Expiring">
          {!matrix || matrix.expiring.length === 0 ? (
            <p className="m-0 text-ink-slate">Nothing expires in the next 30 days.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {matrix.expiring.map((item) => (
                <li
                  key={`${item.staffName}-${item.item}`}
                  className="flex flex-wrap items-center gap-2"
                >
                  <span className="font-semibold">{item.staffName}</span>
                  <span>{item.item}</span>
                  <StatusChip tone="amber">{item.label}</StatusChip>
                  {item.dueOn ? <span className="text-ink-slate">{item.dueOn}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card id="qualifications" title="External qualifications">
        <p className="m-0 text-ink-slate">
          Level 3 and Level 5 diplomas are recorded here, with evidence. SCORM courses cannot stand
          in for them.
        </p>
        {matrix && matrix.qualifications.length > 0 ? (
          <DataTable
            label="External qualifications"
            rowKey={(row) => row.id}
            rows={matrix.qualifications}
            columns={[
              { header: "Staff", cell: (row) => row.staffName },
              { header: "Type", cell: (row) => row.type },
              {
                header: "Status",
                cell: (row) => <StatusChip tone={row.tone}>{row.label}</StatusChip>,
              },
              { header: "Due", cell: (row) => row.dueBy ?? "—" },
              { header: "Achieved", cell: (row) => row.achievedAt ?? "—" },
              {
                header: "Evidence",
                cell: (row) =>
                  row.hasEvidence ? (
                    <Link href={`/learning/matrix/evidence/${row.id}`}>Download</Link>
                  ) : (
                    "None"
                  ),
              },
            ]}
          />
        ) : (
          <p className="m-0 text-ink-slate">No external qualifications recorded.</p>
        )}

        <form action={recordQualificationAction} className="grid gap-3 min-[901px]:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Staff member
            <select
              name="staffId"
              required
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="">Choose</option>
              {(matrix?.staffOptions ?? []).map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Qualification
            <select
              name="type"
              required
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="L3">Level 3</option>
              <option value="L5">Level 5</option>
              <option value="other">Other</option>
            </select>
          </label>
          <Field label="Achieved on" name="achievedAt" type="date" />
          <div className="flex items-end">
            <Button type="submit" variant="primary">
              Record qualification
            </Button>
          </div>
        </form>

        <form action={uploadEvidenceAction} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Qualification record
            <select
              name="qualificationId"
              required
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="">Choose</option>
              {(matrix?.qualifications ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.staffName} · {item.type}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Evidence file
            <input
              name="file"
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              required
              className="min-h-10 font-normal"
            />
          </label>
          <Button type="submit">Upload evidence</Button>
        </form>
      </Card>

      <Card title="Timescales">
        <p className="m-0 text-ink-slate">
          You can change the number of months. The record stays unverified until the regulations are
          checked.
        </p>
        <form action={updateTimescaleAction} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
            Qualification
            <select
              name="type"
              className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
            >
              <option value="L3">Level 3</option>
              <option value="L5">Level 5</option>
            </select>
          </label>
          <Field
            label="Within months"
            name="withinMonths"
            type="number"
            min={1}
            max={120}
            required
            defaultValue={level3?.withinMonths ?? 24}
          />
          <Button type="submit">Save timescale</Button>
        </form>
      </Card>
    </main>
  );
}

function uniqueColumnHeaders(
  columns: readonly MatrixColumn[],
): { courseId: string; header: string }[] {
  const seen = new Map<string, number>();
  return columns.map((column) => {
    const count = seen.get(column.title) ?? 0;
    seen.set(column.title, count + 1);
    return {
      courseId: column.courseId,
      header: count === 0 ? column.title : `${column.title} (${count + 1})`,
    };
  });
}
