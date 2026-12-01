import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { bookSupervisionAction, saveSupervisionNotesAction } from "./actions";
import {
  SupervisionScreen,
  type ScheduleRow,
  type SelectedRecord,
  type StaffOption,
  type SupervisionNotes,
  type SupervisionRecordSummary,
} from "./supervision-screen";

export const metadata = { title: "Supervision · Inkfish Intelligence" };

type BoardResponse = {
  schedule: ScheduleRow[];
  figures: { inDate: number; overdue: number; dueIn14Days: number; staffCovered: number };
  records: SupervisionRecordSummary[];
  staffOptions: StaffOption[];
  supervisorOptions: StaffOption[];
};

type DetailResponse = {
  id: string;
  staffName: string;
  supervisorName: string;
  heldAt: string | null;
  nextDue: string;
  notes: SupervisionNotes | null;
};

export default async function SupervisionPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; flash?: string; error?: string }>;
}) {
  const gate = await guardPage("supervision");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const board = await loadBoard(sealed);
  const selected =
    query.id && board.ok ? await loadDetail(sealed, query.id) : { ok: false as const, error: null };

  return (
    <AppShell
      crumbs={["People", "Supervision"]}
      context="People"
      activeLabel="Supervision"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Workforce",
      }}
    >
      <SupervisionScreen
        summary={gate.copy.summary}
        figures={
          board.ok
            ? board.data.figures
            : { inDate: 0, overdue: 0, dueIn14Days: 0, staffCovered: 0 }
        }
        schedule={board.ok ? board.data.schedule : []}
        records={board.ok ? board.data.records : []}
        staffOptions={board.ok ? board.data.staffOptions : []}
        supervisorOptions={board.ok ? board.data.supervisorOptions : []}
        selected={selected.ok ? toSelected(selected.data) : null}
        flash={flashMessage(query.flash)}
        error={query.error ? decodeURIComponent(query.error) : null}
        loadError={board.ok ? null : board.error}
        bookAction={bookSupervisionAction}
        notesAction={saveSupervisionNotesAction}
      />
    </AppShell>
  );
}

function toSelected(detail: DetailResponse): SelectedRecord {
  return {
    id: detail.id,
    staffName: detail.staffName,
    supervisorName: detail.supervisorName,
    heldAt: detail.heldAt,
    nextDue: detail.nextDue,
    notes: detail.notes ?? {
      wellbeing: "",
      practice: "",
      safeguarding: "",
      learning: "",
      actions: "",
    },
  };
}

async function loadBoard(
  sealed: string | undefined,
): Promise<{ ok: true; data: BoardResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The supervision board could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/supervision`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "The supervision board could not be loaded." };
    return { ok: true, data: (await response.json()) as BoardResponse };
  } catch {
    return { ok: false, error: "The supervision board could not be loaded." };
  }
}

async function loadDetail(
  sealed: string | undefined,
  id: string,
): Promise<{ ok: true; data: DetailResponse } | { ok: false; error: string | null }> {
  if (!sealed) return { ok: false, error: "That supervision record could not be loaded." };
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/supervision/${id}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "That supervision record could not be loaded." };
    return { ok: true, data: (await response.json()) as DetailResponse };
  } catch {
    return { ok: false, error: "That supervision record could not be loaded." };
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "booked") return "Supervision booking saved.";
  if (value === "saved") return "Supervision notes saved.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
