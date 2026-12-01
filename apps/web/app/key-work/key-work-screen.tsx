import Link from "next/link";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { DataTable } from "../../components/data-table";
import { EmptyState } from "../../components/empty-state";
import { KeyFigures } from "../../components/key-figures";
import { ListRow } from "../../components/list-row";
import { PageHeader } from "../../components/page-header";
import { StatusChip, type StatusTone } from "../../components/status-chip";

export type KeyWorkListRow = {
  id: string;
  ref: string;
  preferredName: string;
  homeName: string;
  type: "key_work" | "family_time" | "voice_of_child";
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  summary: string;
  detail: string | null;
  childWords: string | null;
};

export type KeyWorkFigures = {
  open: number;
  thisMonth: number;
  keyWork: number;
  familyTime: number;
  voice: number;
};

export type VoiceQuote = {
  id: string;
  preferredName: string;
  type: KeyWorkListRow["type"];
  words: string;
  occurredAt: string;
};

const tabs = [
  { id: "all", label: "This week" },
  { id: "key_work", label: "Key work" },
  { id: "family_time", label: "Family time" },
  { id: "voice", label: "Voice of the child" },
  { id: "open", label: "Open" },
] as const;

export function KeyWorkScreen({
  summary,
  records,
  figures,
  voices,
  tab,
  loadError,
  flash,
}: {
  summary: string;
  records: readonly KeyWorkListRow[];
  figures: KeyWorkFigures;
  voices: readonly VoiceQuote[];
  tab: string;
  loadError: string | null;
  flash: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Care"
        title="Family time & key work"
        description={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href="/key-work/new?type=key_work" variant="primary">
              Record key work
            </Button>
            <Button href="/key-work/new?type=family_time">Record family time</Button>
            <Button href="/key-work/new?type=voice_of_child">Voice of the child</Button>
          </div>
        }
      />

      {flash ? (
        <p role="status" className="m-0 font-semibold text-[var(--status-green-fg)]">
          {flash}
        </p>
      ) : null}
      {loadError ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {loadError}
        </p>
      ) : null}

      <nav className="flex flex-wrap gap-6 border-b border-[var(--hairline-strong)]" aria-label="Sections">
        {tabs.map((item) => {
          const active = item.id === tab;
          return (
            <Link
              key={item.id}
              href={`/key-work?tab=${item.id}`}
              className={`border-b-2 pb-2.5 text-[length:var(--text-body)] font-semibold no-underline ${
                active ? "border-[var(--ink-accent)] text-ink-night" : "border-transparent text-ink-slate"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <KeyFigures
        figures={[
          {
            label: "Open",
            value: String(figures.open),
            note: figures.open > 0 ? "Awaiting sign-off" : "All signed",
            tone: figures.open > 0 ? "amber" : "green",
          },
          {
            label: "This month",
            value: String(figures.thisMonth),
            note: "Sessions and contact",
            tone: "neutral",
          },
          {
            label: "Key work",
            value: String(figures.keyWork),
            note: "Sessions recorded",
            tone: "neutral",
          },
          {
            label: "Voice",
            value: String(figures.voice),
            note: "In their words",
            tone: "neutral",
          },
        ]}
      />

      <div className="grid gap-[18px] min-[901px]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card title="Sessions and contact">
          {records.length === 0 ? (
            <EmptyState
              icon={<span aria-hidden="true">+</span>}
              title="No records in this view"
              action={<Button href="/key-work/new">Record key work</Button>}
            >
              Record key work, family time and what young people tell us.
            </EmptyState>
          ) : (
            <DataTable
              label="Key work and family time"
              rowKey={(row) => row.id}
              rows={records}
              columns={[
                {
                  header: "Ref",
                  cell: (row) => (
                    <Link href={`/key-work/${row.id}`} className="font-semibold no-underline">
                      {row.ref}
                    </Link>
                  ),
                },
                { header: "Young person", cell: (row) => row.preferredName },
                { header: "Type", cell: (row) => labelType(row.type) },
                { header: "With / theme", cell: (row) => row.detail ?? "—" },
                { header: "When", cell: (row) => formatWhen(row.occurredAt) },
                {
                  header: "Status",
                  cell: (row) => (
                    <StatusChip tone={statusTone(row.status)}>{statusLabel(row.status)}</StatusChip>
                  ),
                },
              ]}
            />
          )}
        </Card>

        <Card title="Voice of the child" actions={<span className="text-[length:var(--text-small)] text-ink-slate">Recent</span>}>
          {voices.length === 0 ? (
            <p className="m-0 text-ink-slate">Words from key work, family time and voice notes will show here.</p>
          ) : (
            <div className="flex flex-col">
              {voices.map((voice) => (
                <Link key={voice.id} href={`/key-work/${voice.id}`} className="no-underline text-inherit">
                  <ListRow
                    title={`“${voice.words}”`}
                    detail={`${voice.preferredName} · ${labelType(voice.type)} · ${formatWhen(voice.occurredAt)}`}
                  />
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}

function labelType(type: KeyWorkListRow["type"]): string {
  if (type === "key_work") return "Key work";
  if (type === "family_time") return "Family time";
  return "Voice of the child";
}

function statusLabel(status: KeyWorkListRow["status"]): string {
  if (status === "draft") return "Draft";
  if (status === "submitted") return "In review";
  return "Signed";
}

function statusTone(status: KeyWorkListRow["status"]): StatusTone {
  if (status === "signed") return "green";
  if (status === "submitted") return "amber";
  return "neutral";
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/London",
  }).format(date);
}
