import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { ShiftScreen, type ShiftBoardView } from "./shift-screen";

export const metadata = { title: "My shift · Inkfish Intelligence" };

export default async function ShiftPage() {
  const gate = await guardPage("shift");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadBoard(sealed);

  return (
    <AppShell
      crumbs={["My work", "My shift"]}
      context="My work"
      activeLabel="My shift"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <ShiftScreen
        summary={gate.copy.summary}
        name={gate.session.name}
        board={loaded.ok ? loaded.data : null}
        loadError={loaded.ok ? null : loaded.error}
      />
    </AppShell>
  );
}

async function loadBoard(
  sealed: string | undefined,
): Promise<{ ok: true; data: ShiftBoardView } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Your shift board could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/shift`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "Your shift board could not be loaded." };
    return { ok: true, data: (await response.json()) as ShiftBoardView };
  } catch {
    return { ok: false, error: "Your shift board could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
