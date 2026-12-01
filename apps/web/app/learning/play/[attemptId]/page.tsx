import { cookies } from "next/headers";
import Link from "next/link";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../../components/app-shell";
import { AccessDenied } from "../../../../components/work-surface";
import { guardPage } from "../../../../lib/page-guard";
import { sessionCookieName } from "../../../../lib/session";
import { ScormPlayer } from "./scorm-player";

export const metadata = { title: "Course player · Inkfish Intelligence" };

type AttemptDetail = {
  id: string;
  courseId: string;
  courseTitle: string;
  packageId: string;
  scormVersion: "1.2" | "2004";
  entryHref: string | null;
  completionStatus: string;
  successStatus: string;
  score: number | null;
  bookmark: string | null;
  cmiData: Record<string, unknown>;
  launch: { url: string; entryHref: string | null };
};

export default async function PlayAttemptPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const gate = await guardPage("my_learning");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const { attemptId } = await params;
  const store = await cookies();
  const attempt = await loadAttempt(store.get(sessionCookieName)?.value, attemptId);

  return (
    <AppShell
      crumbs={["My learning", "Player"]}
      context="My work"
      activeLabel="My learning"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Learning",
      }}
    >
      <main className="flex flex-col gap-[18px]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.14em] text-ink-orange-text uppercase">
              E-learning
            </p>
            <h1 className="m-0 text-[length:var(--text-h1)] font-bold tracking-[-0.025em]">
              {attempt.ok ? attempt.data.courseTitle : "Course player"}
            </h1>
            <p className="m-0 mt-1 text-[length:var(--text-small)] text-ink-slate">
              {attempt.ok
                ? `SCORM ${attempt.data.scormVersion} · progress saves when the course commits`
                : "This attempt could not be loaded."}
            </p>
          </div>
          <Link
            href="/learning"
            className="inline-flex min-h-10 items-center justify-center rounded-flat border border-[var(--glass-btn-border)] bg-[var(--glass-btn)] px-4 text-[length:var(--text-small)] font-semibold"
          >
            Back to my learning
          </Link>
        </div>

        {attempt.ok ? (
          <ScormPlayer
            attemptId={attempt.data.id}
            scormVersion={attempt.data.scormVersion}
            courseTitle={attempt.data.courseTitle}
            entryHref={attempt.data.entryHref || attempt.data.launch.entryHref || "index.html"}
            cmiData={attempt.data.cmiData}
            bookmark={attempt.data.bookmark}
            learnerName={gate.session.name}
            learnerId={gate.session.userId}
          />
        ) : (
          <p className="m-0 rounded-flat border border-status-red-fg/20 bg-status-red-bg px-4 py-3 text-[length:var(--text-small)] font-semibold text-status-red-fg">
            {attempt.error}
          </p>
        )}
      </main>
    </AppShell>
  );
}

async function loadAttempt(
  sealed: string | undefined,
  attemptId: string,
): Promise<{ ok: true; data: AttemptDetail } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "Sign in again to continue." };
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/learning/attempts/${attemptId}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "That attempt could not be loaded." };
    return { ok: true, data: (await response.json()) as AttemptDetail };
  } catch {
    return { ok: false, error: "That attempt could not be loaded." };
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
