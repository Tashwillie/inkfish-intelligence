import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import {
  StaffScreen,
  type HomeOption,
  type StaffExpiringItem,
  type StaffListRow,
} from "./staff-screen";

export const metadata = { title: "Staff · Inkfish Intelligence" };

type StaffResponse = {
  people: StaffListRow[];
  figures: {
    inPost: number;
    leavers: number;
    dbsInDate: number;
    level3OrAbove: number;
    supervisionInDate: number;
  };
  expiring: StaffExpiringItem[];
};

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; homeId?: string }>;
}) {
  const gate = await guardPage("staff");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const params = await searchParams;
  const status =
    params.status === "leavers" || params.status === "all" ? params.status : "in_post";
  const homeId = params.homeId && params.homeId.length > 0 ? params.homeId : null;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const [loaded, homes] = await Promise.all([loadStaff(sealed, status, homeId), loadHomes(sealed)]);

  return (
    <AppShell
      crumbs={["People", "Staff"]}
      context="People"
      activeLabel="Staff"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Workforce",
      }}
    >
      <StaffScreen
        summary={gate.copy.summary}
        people={loaded.ok ? loaded.data.people : []}
        figures={
          loaded.ok
            ? loaded.data.figures
            : { inPost: 0, leavers: 0, dbsInDate: 0, level3OrAbove: 0, supervisionInDate: 0 }
        }
        expiring={loaded.ok ? loaded.data.expiring : []}
        homes={homes}
        status={status}
        homeId={homeId}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadStaff(
  sealed: string | undefined,
  status: string,
  homeId: string | null,
): Promise<{ ok: true; data: StaffResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The staff list could not be loaded." };
  const query = new URLSearchParams({ status });
  if (homeId) query.set("homeId", homeId);
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/staff?${query}`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "The staff list could not be loaded." };
    return { ok: true, data: (await response.json()) as StaffResponse };
  } catch {
    return { ok: false, error: "The staff list could not be loaded." };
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
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
