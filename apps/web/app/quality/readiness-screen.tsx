import Link from "next/link";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export interface StandardRollup {
  code: string;
  title: string;
  status: "red" | "amber" | "green" | "none";
  red: number;
  amber: number;
  green: number;
}

export interface ReadinessResult {
  ruleCode: string;
  standardCode: string;
  description: string;
  regulationReference: string;
  regulationVerified: boolean;
  scopeType: string;
  scopeId: string;
  status: "red" | "amber" | "green";
  explanation: string;
  evidenceRecordIds: readonly string[];
}

const tone: Record<StandardRollup["status"] | ReadinessResult["status"], StatusTone> = {
  red: "red",
  amber: "amber",
  green: "green",
  none: "neutral",
};

const words: Record<StandardRollup["status"], string> = {
  red: "Red",
  amber: "Amber",
  green: "Green",
  none: "No results",
};

export function ReadinessScreen({
  summary,
  standards,
  loadError,
}: {
  summary: string;
  standards: readonly StandardRollup[];
  loadError: string | null;
}) {
  const red = standards.reduce((sum, item) => sum + item.red, 0);
  const amber = standards.reduce((sum, item) => sum + item.amber, 0);
  const green = standards.reduce((sum, item) => sum + item.green, 0);
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Quality" title="Ofsted readiness" description={summary} />
      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {loadError}
        </p>
      ) : null}
      <KeyFigures
        figures={[
          { label: "Red", value: String(red), tone: red > 0 ? "red" : "green" },
          { label: "Amber", value: String(amber), tone: amber > 0 ? "amber" : "green" },
          { label: "Green", value: String(green), tone: "green" },
          { label: "Standards", value: String(standards.length), tone: "neutral" },
        ]}
      />
      <Card title="Quality standards">
        {standards.length === 0 ? (
          <EmptyState icon={null} title="No standards yet">
            The nightly check has not written any results.
          </EmptyState>
        ) : (
          <DataTable
            label="Quality standards"
            rowKey={(row) => row.code}
            rows={standards}
            columns={[
              {
                header: "Standard",
                cell: (row) => (
                  <Link href={`/quality/standards/${row.code}`} className="font-semibold no-underline">
                    {row.code} {row.title}
                  </Link>
                ),
              },
              {
                header: "Status",
                cell: (row) => <StatusChip tone={tone[row.status]}>{words[row.status]}</StatusChip>,
              },
              { header: "Red", cell: (row) => String(row.red) },
              { header: "Amber", cell: (row) => String(row.amber) },
              { header: "Green", cell: (row) => String(row.green) },
            ]}
          />
        )}
      </Card>
    </main>
  );
}

export function StandardDetailScreen({
  code,
  title,
  results,
  loadError,
}: {
  code: string;
  title: string;
  results: readonly ReadinessResult[];
  loadError: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Quality"
        title={`${code} ${title}`}
        description="Each row is the latest result for that rule. It names the regulation and the source records."
      />
      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {loadError}
        </p>
      ) : null}
      <p className="m-0">
        <Link href="/quality">Back to readiness</Link>
      </p>
      <Card title="Results">
        {results.length === 0 ? (
          <EmptyState icon={null} title="No results for this standard">
            Run the nightly check, or sign a record that this standard uses.
          </EmptyState>
        ) : (
          <DataTable
            label={`${code} results`}
            rowKey={(row) => `${row.ruleCode}-${row.scopeId}`}
            rows={results}
            columns={[
              { header: "Rule", cell: (row) => row.ruleCode },
              {
                header: "Status",
                cell: (row) => <StatusChip tone={tone[row.status]}>{words[row.status]}</StatusChip>,
              },
              {
                header: "Regulation",
                cell: (row) =>
                  row.regulationVerified ? row.regulationReference : `${row.regulationReference} (not verified)`,
              },
              { header: "Why", cell: (row) => row.explanation },
              {
                header: "Source records",
                cell: (row) => (row.evidenceRecordIds.length > 0 ? row.evidenceRecordIds.join(", ") : "None"),
              },
            ]}
          />
        )}
      </Card>
    </main>
  );
}
