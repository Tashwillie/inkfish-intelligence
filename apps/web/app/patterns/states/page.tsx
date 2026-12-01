import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { DataTable } from "../../../components/data-table";
import { EmptyState } from "../../../components/empty-state";
import { Field } from "../../../components/field";
import { Filter } from "../../../components/filter";
import { IconDocument, IconSearch, IconTick } from "../../../components/icons";
import { KeyFigures } from "../../../components/key-figures";
import { ListRow } from "../../../components/list-row";
import { Notice } from "../../../components/notice";
import { PageHeader } from "../../../components/page-header";
import { ProgressBar } from "../../../components/progress-bar";
import { SkeletonList } from "../../../components/skeleton-list";
import { StatusChip } from "../../../components/status-chip";
import { Tabs } from "../../../components/tabs";
import type { StatusTone } from "../../../components/status-chip";

export const metadata = {
  title: "Empty, loading and error states · Inkfish Intelligence",
};

const grid = "grid grid-cols-1 items-start gap-[18px] min-[901px]:grid-cols-3";
const note = "text-[length:var(--text-small)] text-ink-slate";

const statusRows: readonly {
  state: string;
  tone: StatusTone;
  chip: string;
  used: string;
  paired: string;
}[] = [
  {
    state: "On track",
    tone: "green",
    chip: "On track",
    used: "In date, met, signed, sent",
    paired: "A word and a dot, never colour alone",
  },
  {
    state: "Attention",
    tone: "amber",
    chip: "Due soon",
    used: "Due, partial, awaiting someone",
    paired: "The date or time left",
  },
  {
    state: "Act now",
    tone: "red",
    chip: "Overdue",
    used: "Overdue, gap, high risk",
    paired: "The owner and next step",
  },
  {
    state: "Neutral",
    tone: "neutral",
    chip: "Planned",
    used: "Scheduled, info, not required",
    paired: "—",
  },
  {
    state: "AI draft",
    tone: "ai",
    chip: "AI draft",
    used: "Anything written by Inkfish AI and not yet approved",
    paired: "Sources and Approve / Edit / Reject",
  },
];

export default function StatesPage() {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Design system"
        title="Empty, loading and error states"
        description="The same patterns on every list, dashboard and form. Each says what happened and what to do next."
      />

      <div className={grid}>
        <Card title="Empty · nothing yet">
          <EmptyState
            icon={<IconDocument />}
            title="No logs yet today"
            action={
              <Button variant="primary" size="small">
                New log
              </Button>
            }
          >
            The first log of the shift will appear here. You can dictate one in under a minute.
          </EmptyState>
        </Card>
        <Card title="Empty · no results">
          <EmptyState
            icon={<IconSearch />}
            title="No records match these filters"
            action={
              <Button variant="primary" size="small">
                Clear filters
              </Button>
            }
          >
            Try a wider date range, or clear the filters.
          </EmptyState>
        </Card>
        <Card title="Empty · all done">
          <EmptyState icon={<IconTick />} title="You are up to date">
            No tasks are waiting for you. Next: handover at 21:30.
          </EmptyState>
        </Card>
      </div>

      <div className={grid}>
        <Card title="Loading · skeleton">
          <SkeletonList />
          <p className={note}>Shown for loads over 300 ms. No spinners on whole pages.</p>
        </Card>
        <Card title="Saving and saved">
          <div className="flex min-h-[230px] flex-col justify-center gap-3">
            <div className="flex flex-wrap gap-2">
              <StatusChip tone="neutral">Saving…</StatusChip>
              <StatusChip tone="green">Saved 17:33</StatusChip>
              <StatusChip tone="amber">Saved on this device</StatusChip>
              <StatusChip tone="red">Not saved</StatusChip>
            </div>
            <p className={note}>Autosave every 5 seconds and on every field exit. The status sits beside the form title.</p>
          </div>
        </Card>
        <Card title="Permission">
          <div className="flex min-h-[230px] flex-col justify-center gap-2.5">
            <Notice tone="red">
              You do not have access to safeguarding records. Ask your Registered Manager if you need this for your
              work.
            </Notice>
            <div className="flex flex-wrap gap-2">
              <Button size="small">Request access</Button>
              <Button size="small">Go back</Button>
            </div>
          </div>
        </Card>
      </div>

      <div className={grid}>
        <Card title="Form errors">
          <div className="flex min-h-[260px] flex-col justify-center gap-2.5">
            <Notice tone="red">There is a problem: 2 fields need your attention.</Notice>
            <Field label="Date and time" defaultValue="32 Feb" error="Enter a real date, like 20 Feb 2027" />
            <Field label="Second checker" defaultValue="" error="A second person must confirm this dose" />
          </div>
        </Card>
        <Card title="Something failed">
          <div className="flex min-h-[260px] flex-col justify-center gap-2.5">
            <Notice tone="red">We could not load incidents. Your records are safe. Reference: [ID]</Notice>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="small">
                Try again
              </Button>
              <Button size="small">Report a problem</Button>
            </div>
            <p className={note}>Errors never show technical text to staff.</p>
          </div>
        </Card>
        <Card title="Confirm a serious action">
          <div className="flex min-h-[260px] flex-col justify-center gap-2.5">
            <div className="flex flex-col gap-2.5 border border-ink-teal p-4">
              <p className="m-0 font-bold">Sign this log?</p>
              <p className={note}>Signed logs cannot be changed, only added to.</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="small">
                  Sign log
                </Button>
                <Button size="small">Keep editing</Button>
              </div>
            </div>
            <p className={note}>Used for sign, send to Ofsted, share with a council, and delete draft.</p>
          </div>
        </Card>
      </div>

      <Card title="Status colours and words" flush>
        <DataTable
          label="Status colours and words"
          rowKey={(row) => row.state}
          columns={[
            { header: "State", cell: (row) => row.state },
            { header: "Chip", cell: (row) => <StatusChip tone={row.tone}>{row.chip}</StatusChip> },
            { header: "Used for", cell: (row) => row.used },
            { header: "Always paired with", cell: (row) => row.paired },
          ]}
          rows={statusRows}
        />
      </Card>

      <KeyFigures
        figures={[
          { label: "Logs today", value: "0", note: "Nothing yet", tone: "neutral" },
          { label: "Tasks due", value: "2", note: "Due soon", tone: "amber" },
          { label: "Overdue", value: "1", note: "Act now", tone: "red" },
          { label: "Signed", value: "6", note: "On track", tone: "green" },
        ]}
      />

      <div className={grid}>
        <Card title="Tabs, filter and progress">
          <Tabs
            label="Shift range"
            tabs={[
              { id: "today", label: "Today", panel: <p>Today&apos;s records.</p> },
              { id: "week", label: "This week", panel: <p>This week&apos;s records.</p> },
              { id: "month", label: "This month", panel: <p>This month&apos;s records.</p> },
            ]}
          />
          <Filter
            label="Date range"
            options={[
              { value: "today", label: "Today" },
              { value: "week", label: "This week" },
            ]}
          />
          <ProgressBar label="Shift records signed" value={40} />
        </Card>
        <Card title="List rows" flush>
          <ListRow title="Morning handover" detail="21:30">
            <StatusChip tone="neutral">Planned</StatusChip>
          </ListRow>
          <ListRow title="Daily log" detail="Not started">
            <Button size="small" variant="primary">
              New log
            </Button>
          </ListRow>
        </Card>
        <Card title="Button styles">
          <div className="flex min-h-[120px] flex-wrap items-center gap-2">
            <Button>Default</Button>
            <Button variant="primary">Primary</Button>
            <Button variant="dark">Dark</Button>
          </div>
        </Card>
      </div>
    </main>
  );
}
