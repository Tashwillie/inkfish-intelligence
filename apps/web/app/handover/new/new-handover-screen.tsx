import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { createAndSubmitHandover } from "../actions";

export type HomeOption = { id: string; name: string };

export function NewHandoverScreen({
  summary,
  homes,
  defaultHomeId,
  defaultOccurredAt,
  error,
}: {
  summary: string;
  homes: readonly HomeOption[];
  defaultHomeId: string;
  defaultOccurredAt: string;
  error: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="My work"
        title="Start handover"
        description={summary}
        actions={<Button href="/handover">Cancel</Button>}
      />

      {error ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {error}
        </p>
      ) : null}

      {homes.length === 0 ? (
        <Card title="Handover">
          <p className="m-0 text-ink-slate">No homes are in scope for a handover.</p>
        </Card>
      ) : (
        <form action={createAndSubmitHandover} className="flex flex-col gap-[18px]">
          <Card title="Summary">
            <div className="grid gap-4 min-[901px]:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Home
                <select
                  name="homeId"
                  required
                  defaultValue={defaultHomeId}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  {homes.map((home) => (
                    <option key={home.id} value={home.id}>
                      {home.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Date and time
                <input
                  type="datetime-local"
                  name="occurredAt"
                  required
                  defaultValue={defaultOccurredAt}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                From shift
                <input
                  name="fromShift"
                  placeholder="Late"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                To shift
                <input
                  name="toShift"
                  placeholder="Night"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Handover summary
                <textarea
                  name="summary"
                  rows={6}
                  required
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Risks to watch
                <textarea
                  name="risks"
                  rows={3}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold min-[901px]:col-span-2">
                Outstanding for the next shift
                <textarea
                  name="tasks"
                  rows={3}
                  className="rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-normal"
                />
              </label>
            </div>
          </Card>

          <Card title="Handover checks">
            <div className="flex flex-col gap-2">
              {[
                ["medicationCounted", "Medication counted and MAR signed"],
                ["keysHanded", "Keys and fobs handed over"],
                ["pettyCash", "Petty cash counted"],
                ["sharpsLocked", "Sharps and COSHH cupboard locked"],
                ["doorAlarm", "Door alarm on where the plan requires it"],
                ["vehicleKeys", "Vehicle keys and fuel logged"],
              ].map(([name, label]) => (
                <label key={name} className="flex items-center gap-2.5 text-[length:var(--text-body)]">
                  <input type="checkbox" name={name} className="size-5" />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary">
              Save and send for sign-off
            </Button>
            <Button href="/handover">Cancel</Button>
          </div>
        </form>
      )}
    </main>
  );
}
