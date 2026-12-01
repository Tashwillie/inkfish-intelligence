import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { requestSummaryAction } from "../../ai/summaries/actions";
import { HouseDashboardScreen, type HouseBoardView } from "./house-dashboard-screen";

export const metadata = { title: "House dashboard · Inkfish Intelligence" };

export default async function HousePage({ params }: { params: Promise<{ homeId: string }> }) {
  const { homeId } = await params;
  const gate = await guardPage("home", homeId);
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const store = await cookies();
  const loaded = await loadBoard(store.get(sessionCookieName)?.value, homeId);

  return (
    <AppShell
      crumbs={["Overview", gate.copy.title]}
      context="House dashboard"
      activeLabel="Homes"
      houseId={homeId}
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: loaded.ok ? loaded.data.homeName : "Your home",
      }}
    >
      <div className="mb-[18px] flex flex-wrap gap-2">
        <form action={requestSummaryAction}>
          <input type="hidden" name="homeId" value={homeId} />
          <input type="hidden" name="kind" value="daily" />
          <input type="hidden" name="back" value={`/homes/${homeId}`} />
          <button type="submit" className="min-h-10 rounded-flat border border-[var(--glass-button-border)] bg-[var(--glass-button)] px-4 font-semibold">
            Draft daily summary
          </button>
        </form>
        <form action={requestSummaryAction}>
          <input type="hidden" name="homeId" value={homeId} />
          <input type="hidden" name="kind" value="weekly" />
          <input type="hidden" name="back" value={`/homes/${homeId}`} />
          <button type="submit" className="min-h-10 rounded-flat border border-[var(--glass-button-border)] bg-[var(--glass-button)] px-4 font-semibold">
            Draft weekly digest
          </button>
        </form>
      </div>
      <HouseDashboardScreen
        summary={gate.copy.summary}
        board={loaded.ok ? loaded.data : null}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadBoard(
  sealed: string | undefined,
  homeId: string,
): Promise<{ ok: true; data: HouseBoardView } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "This house board could not be loaded." };
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/homes/${homeId}/board`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "This house board could not be loaded." };
    return { ok: true, data: (await response.json()) as HouseBoardView };
  } catch {
    return { ok: false, error: "This house board could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
