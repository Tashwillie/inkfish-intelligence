import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { createTaskAction } from "../actions";

export const metadata = { title: "New task · Inkfish Intelligence" };

export default async function NewTaskPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const gate = await guardPage("new_task");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const homeId = gate.session.homeIds[0] ?? "";

  return (
    <AppShell
      crumbs={["Tasks & alerts", "New task"]}
      context="My work"
      activeLabel="Tasks & alerts"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <main className="flex flex-col gap-[18px]">
        <PageHeader
          eyebrow="My work"
          title="New task"
          description={gate.copy.summary}
          actions={<Button href="/tasks">Cancel</Button>}
        />
        {query.error ? (
          <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
            {decodeURIComponent(query.error)}
          </p>
        ) : null}
        {!homeId ? (
          <Card title="Task">
            <p className="m-0 text-ink-slate">No home is in scope to assign a task.</p>
          </Card>
        ) : (
          <form action={createTaskAction} className="flex flex-col gap-[18px]">
            <input type="hidden" name="homeId" value={homeId} />
            <Card title="Task">
              <div className="grid gap-4">
                <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                  Title
                  <input
                    name="title"
                    required
                    className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                  Priority
                  <select
                    name="priority"
                    defaultValue="medium"
                    className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                  Due
                  <input
                    type="datetime-local"
                    name="dueAt"
                    className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                  Notes
                  <textarea
                    name="notes"
                    rows={3}
                    className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                  />
                </label>
              </div>
            </Card>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary">
                Create task
              </Button>
              <Button href="/tasks">Cancel</Button>
            </div>
          </form>
        )}
      </main>
    </AppShell>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
