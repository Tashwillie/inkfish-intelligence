import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { startAttemptAction } from "./actions";
import { MyLearningScreen, type MyLearningItem } from "./my-learning-screen";

export const metadata = { title: "My learning · Inkfish Intelligence" };

type BoardResponse = {
  items: MyLearningItem[];
  figures: { inProgress: number; completed: number; available: number };
};

export default async function MyLearningPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const gate = await guardPage("my_learning");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const store = await cookies();
  const board = await loadBoard(store.get(sessionCookieName)?.value);

  return (
    <AppShell
      crumbs={["My work", "My learning"]}
      context="My work"
      activeLabel="My learning"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Learning",
      }}
    >
      <MyLearningScreen
        summary={gate.copy.summary}
        items={board.ok ? board.data.items : []}
        figures={
          board.ok ? board.data.figures : { inProgress: 0, completed: 0, available: 0 }
        }
        error={
          query.error
            ? decodeURIComponent(query.error)
            : board.ok
              ? null
              : board.error
        }
        startAttemptAction={startAttemptAction}
        showCatalogueLink={
          gate.session.role === "registered_manager" || gate.session.role === "responsible_individual"
        }
      />
    </AppShell>
  );
}

async function loadBoard(
  sealed: string | undefined,
): Promise<{ ok: true; data: BoardResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Your learning list could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/learning`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "Your learning list could not be loaded." };
    return { ok: true, data: (await response.json()) as BoardResponse };
  } catch {
    return { ok: false, error: "Your learning list could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
