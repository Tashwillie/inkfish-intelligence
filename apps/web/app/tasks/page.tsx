import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { TasksScreen, type AlertRow, type TaskRow } from "./tasks-screen";

export const metadata = { title: "Tasks & alerts · Inkfish Intelligence" };

type ListResponse = {
  tasks: readonly TaskRow[];
  alerts: readonly AlertRow[];
  figures: { open: number; overdue: number; high: number; alerts: number };
};

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; flash?: string; error?: string }>;
}) {
  const gate = await guardPage("tasks");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const tab = parseTab(query.tab);
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadList(sealed, tab);

  return (
    <AppShell
      crumbs={["My work", "Tasks & alerts"]}
      context="My work"
      activeLabel="Tasks & alerts"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <TasksScreen
        summary={gate.copy.summary}
        tasks={loaded.ok ? loaded.data.tasks : []}
        alerts={loaded.ok ? loaded.data.alerts : []}
        figures={
          loaded.ok ? loaded.data.figures : { open: 0, overdue: 0, high: 0, alerts: 0 }
        }
        tab={tab}
        loadError={loaded.ok ? null : loaded.error}
        flash={flashMessage(query.flash)}
        error={query.error ? decodeURIComponent(query.error) : null}
      />
    </AppShell>
  );
}

function parseTab(value: string | undefined): string {
  if (value === "alerts" || value === "team" || value === "completed") return value;
  return "mine";
}

async function loadList(
  sealed: string | undefined,
  tab: string,
): Promise<{ ok: true; data: ListResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Tasks could not be loaded." };
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/tasks?tab=${encodeURIComponent(tab)}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "Tasks could not be loaded." };
    return { ok: true, data: (await response.json()) as ListResponse };
  } catch {
    return { ok: false, error: "Tasks could not be loaded." };
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "created") return "Task created.";
  if (value === "done") return "Task marked done.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
