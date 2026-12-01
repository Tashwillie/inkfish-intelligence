import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { StaffProfileScreen, type StaffProfileView } from "./staff-profile-screen";

export const metadata = { title: "Staff profile · Inkfish Intelligence" };

export default async function StaffProfilePage({
  params,
}: {
  params: Promise<{ staffId: string }>;
}) {
  const { staffId } = await params;
  const gate = await guardPage("staff_profile");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const store = await cookies();
  const loaded = await loadProfile(store.get(sessionCookieName)?.value, staffId);

  return (
    <AppShell
      crumbs={["People", loaded.ok ? loaded.data.name : "Staff profile"]}
      context="People"
      activeLabel="Staff"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Workforce",
      }}
    >
      <StaffProfileScreen
        summary={gate.copy.summary}
        profile={loaded.ok ? loaded.data : null}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadProfile(
  sealed: string | undefined,
  staffId: string,
): Promise<{ ok: true; data: StaffProfileView } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "That staff profile could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/staff/${staffId}`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "That staff profile could not be loaded." };
    return { ok: true, data: (await response.json()) as StaffProfileView };
  } catch {
    return { ok: false, error: "That staff profile could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
