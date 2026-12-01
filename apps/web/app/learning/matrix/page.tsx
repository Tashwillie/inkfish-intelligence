import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { recordQualificationAction, updateTimescaleAction, uploadEvidenceAction } from "./actions";
import { MatrixScreen, type HomeOption, type TrainingMatrixData } from "./matrix-screen";

export const metadata = { title: "Training matrix · Inkfish Intelligence" };

export default async function TrainingMatrixPage({
  searchParams,
}: {
  searchParams: Promise<{ homeId?: string; error?: string }>;
}) {
  const gate = await guardPage("training_matrix");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const params = await searchParams;
  const homeId = params.homeId && params.homeId.length > 0 ? params.homeId : null;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const [matrix, homes] = await Promise.all([loadMatrix(sealed, homeId), loadHomes(sealed)]);

  return (
    <AppShell
      crumbs={["Learning", "Training matrix"]}
      context="People"
      activeLabel="Training matrix"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Learning",
      }}
    >
      <MatrixScreen
        summary={gate.copy.summary}
        matrix={matrix.ok ? matrix.data : null}
        homes={homes}
        homeId={homeId}
        loadError={matrix.ok ? null : matrix.error}
        formError={params.error ? decodeURIComponent(params.error) : null}
        recordQualificationAction={recordQualificationAction}
        uploadEvidenceAction={uploadEvidenceAction}
        updateTimescaleAction={updateTimescaleAction}
      />
    </AppShell>
  );
}

async function loadMatrix(
  sealed: string | undefined,
  homeId: string | null,
): Promise<{ ok: true; data: TrainingMatrixData } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The training matrix could not be loaded." };
  const query = new URLSearchParams();
  if (homeId) query.set("homeId", homeId);
  const suffix = query.size > 0 ? `?${query}` : "";
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/training/matrix${suffix}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "The training matrix could not be loaded." };
    return { ok: true, data: (await response.json()) as TrainingMatrixData };
  } catch {
    return { ok: false, error: "The training matrix could not be loaded." };
  }
}

async function loadHomes(sealed: string | undefined): Promise<HomeOption[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/homes`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { homes?: HomeOption[] };
    return Array.isArray(body.homes) ? body.homes : [];
  } catch {
    return [];
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  const first = parts[0] ?? "";
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const second = parts[1] ?? "";
  return `${first[0] ?? ""}${second[0] ?? ""}`.toUpperCase();
}
