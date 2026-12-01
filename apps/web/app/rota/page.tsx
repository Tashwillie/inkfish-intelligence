import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import {
  addShiftAction,
  createLeaveAction,
  decideLeaveAction,
  importCsvAction,
} from "./actions";
import {
  RotaScreen,
  type HomeOption,
  type ImportReport,
  type LeaveRow,
  type RotaShiftRow,
  type StaffOption,
} from "./rota-screen";

export const metadata = { title: "Rota & leave · Inkfish Intelligence" };

type BoardResponse = {
  weekStart: string;
  weekEnd: string;
  homeId: string | null;
  days: string[];
  figures: {
    shiftsThisWeek: number;
    hoursThisWeek: number;
    leaveOpen: number;
    leaveInWeek: number;
  };
  shifts: RotaShiftRow[];
  leave: LeaveRow[];
  staffOptions: StaffOption[];
  homeOptions: HomeOption[];
};

export default async function RotaPage({
  searchParams,
}: {
  searchParams: Promise<{
    weekStart?: string;
    homeId?: string;
    flash?: string;
    error?: string;
    report?: string;
  }>;
}) {
  const gate = await guardPage("rota");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const store = await cookies();
  const board = await loadBoard(store.get(sessionCookieName)?.value, query.weekStart, query.homeId);

  return (
    <AppShell
      crumbs={["People", "Rota & leave"]}
      context="People"
      activeLabel="Rota"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Workforce",
      }}
    >
      <RotaScreen
        summary={gate.copy.summary}
        weekStart={board.ok ? board.data.weekStart : query.weekStart ?? ""}
        weekEnd={board.ok ? board.data.weekEnd : ""}
        homeId={board.ok ? board.data.homeId : query.homeId ?? null}
        days={board.ok ? board.data.days : []}
        figures={
          board.ok
            ? board.data.figures
            : { shiftsThisWeek: 0, hoursThisWeek: 0, leaveOpen: 0, leaveInWeek: 0 }
        }
        shifts={board.ok ? board.data.shifts : []}
        leave={board.ok ? board.data.leave : []}
        staffOptions={board.ok ? board.data.staffOptions : []}
        homeOptions={board.ok ? board.data.homeOptions : []}
        importReport={parseReport(query.report)}
        flash={flashMessage(query.flash)}
        error={query.error ? decodeURIComponent(query.error) : null}
        loadError={board.ok ? null : board.error}
        addShiftAction={addShiftAction}
        createLeaveAction={createLeaveAction}
        decideLeaveAction={decideLeaveAction}
        importCsvAction={importCsvAction}
      />
    </AppShell>
  );
}

async function loadBoard(
  sealed: string | undefined,
  weekStart: string | undefined,
  homeId: string | undefined,
): Promise<{ ok: true; data: BoardResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The rota could not be loaded." };
  const query = new URLSearchParams();
  if (weekStart) query.set("weekStart", weekStart);
  if (homeId) query.set("homeId", homeId);
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/rota?${query}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "The rota could not be loaded." };
    return { ok: true, data: (await response.json()) as BoardResponse };
  } catch {
    return { ok: false, error: "The rota could not be loaded." };
  }
}

function parseReport(value: string | undefined): ImportReport {
  if (!value) return null;
  try {
    const json = Buffer.from(value, "base64url").toString("utf8");
    const parsed = JSON.parse(json) as ImportReport;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "shift") return "Shift saved.";
  if (value === "leave") return "Leave request submitted.";
  if (value === "decided") return "Leave decision saved.";
  if (value === "imported") return "Rota CSV imported.";
  if (value === "import-failed") return "CSV validation failed. Nothing was written.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
