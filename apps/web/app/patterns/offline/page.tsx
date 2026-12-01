import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { Notice } from "../../../components/notice";
import { PageHeader } from "../../../components/page-header";
import { StatusChip } from "../../../components/status-chip";
import { ConflictPanelDemo } from "./conflict-panel-demo";
import { SyncStatusDemo } from "./sync-status-demo";
import type { OfflineDraftRecord } from "../../../lib/offline/types";
import { DRAFT_TTL_MS } from "../../../lib/offline/types";

export const metadata = {
  title: "Offline and sync · Inkfish Intelligence",
};

const sampleConflict: OfflineDraftRecord = {
  id: "00000000-0000-4000-8000-000000000801",
  serverId: "00000000-0000-4000-8000-000000000802",
  recordType: "daily_log",
  userId: "00000000-0000-4000-8000-000000000201",
  tenantId: "00000000-0000-4000-8000-000000000202",
  payload: {
    childId: "00000000-0000-4000-8000-000000000721",
    occurredAt: "2026-11-18T17:33:00.000Z",
    whatHappened: "Jamie chose pasta for dinner and helped lay the table. In key work he said he wants more family time.",
    childWords: "I want to see my brother more.",
    staffPresent: "Pat Ellison",
    notes: "",
    standards: ["QS2"],
  },
  updatedAt: "2026-11-18T17:33:00.000Z",
  createdAt: "2026-11-18T17:30:00.000Z",
  baseVersion: 1,
  syncState: "conflict",
  conflictServerPayload: {
    childId: "00000000-0000-4000-8000-000000000721",
    occurredAt: "2026-11-18T17:35:00.000Z",
    whatHappened:
      "Jamie chose pasta for dinner. In key work he said he wants more family time. Agreed to raise this with his social worker.",
    childWords: "I want to see my brother more.",
    staffPresent: "Alex Morgan",
    notes: "",
    standards: ["QS2", "QS6"],
  },
  conflictServerVersion: 2,
};

export default function OfflineSyncPage() {
  const hours = DRAFT_TTL_MS / (60 * 60 * 1000);
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Design system"
        title="Offline and sync"
        description="Tablets in a home lose wifi. Staff keep recording; nothing is lost; conflicts are settled by a person."
      />

      <div className="grid gap-[18px] min-[901px]:grid-cols-3">
        <Card title="Top bar · online">
          <SyncStatusDemo phase="online" label="Synced 1 min ago" />
          <p className="m-0 mt-3 text-[length:var(--text-small)] text-ink-slate">Default state. Quiet.</p>
        </Card>
        <Card title="Top bar · offline">
          <SyncStatusDemo phase="offline" label="Offline · 3 drafts saved on this tablet" />
          <p className="m-0 mt-3 text-[length:var(--text-small)] text-ink-slate">
            Amber stays until sync completes.
          </p>
        </Card>
        <Card title="Top bar · syncing">
          <SyncStatusDemo phase="syncing" label="Syncing 2 of 3…" />
          <p className="m-0 mt-3 text-[length:var(--text-small)] text-ink-slate">Shows progress while drafts upload.</p>
        </Card>
      </div>

      <ConflictPanelDemo draft={sampleConflict} />

      <Notice tone="neutral">
        Signed records never conflict: they cannot be edited, only added to.
      </Notice>

      <Card title="What works offline">
        <ul className="m-0 flex list-none flex-col p-0">
          {[
            ["Write logs", "Saved on the device, encrypted", "Yes"],
            ["View today's plans and risk summaries", "Cached at shift start", "Later"],
            ["Inkfish AI", "Needs a connection", "No"],
            ["Sign-off by manager", "Needs a connection", "No"],
          ].map(([task, note, ok]) => (
            <li
              key={task}
              className="flex flex-wrap items-center gap-3 border-b border-[var(--glass-card-border)] py-2.5 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <p className="m-0 font-semibold">{task}</p>
                <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{note}</p>
              </div>
              <StatusChip tone={ok === "Yes" ? "green" : ok === "Later" ? "amber" : "neutral"}>{ok}</StatusChip>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Rules">
        <ul className="m-0 flex list-none flex-col p-0">
          <li className="flex flex-wrap items-center gap-3 border-b border-[var(--glass-card-border)] py-2.5">
            <div className="min-w-0 flex-1">
              <p className="m-0 font-semibold">Drafts on device</p>
              <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
                Encrypted · wiped after sync or after {hours} hours
              </p>
            </div>
            <StatusChip tone="neutral">Security</StatusChip>
          </li>
          <li className="flex flex-wrap items-center gap-3 border-b border-[var(--glass-card-border)] py-2.5">
            <div className="min-w-0 flex-1">
              <p className="m-0 font-semibold">Offline limit</p>
              <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
                {hours} hours, then the draft is removed from this tablet
              </p>
            </div>
            <StatusChip tone="neutral">FR-REC-4</StatusChip>
          </li>
          <li className="flex flex-wrap items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="m-0 font-semibold">Conflicts</p>
              <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
                A person chooses keep mine or keep theirs. No automatic merge.
              </p>
            </div>
            <StatusChip tone="neutral">Policy</StatusChip>
          </li>
        </ul>
        <div className="mt-4">
          <Button href="/logs/new" variant="primary" size="small">
            Try a new log
          </Button>
        </div>
      </Card>
    </main>
  );
}
