import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import {
  KeyWorkScreen,
  type KeyWorkFigures,
  type KeyWorkListRow,
  type VoiceQuote,
} from "./key-work-screen";

export const metadata = { title: "Family time & key work · Inkfish Intelligence" };

type ListResponse = {
  records: readonly KeyWorkListRow[];
  figures: KeyWorkFigures;
  voices: readonly VoiceQuote[];
};

export default async function KeyWorkPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; flash?: string }>;
}) {
  const gate = await guardPage("key_work");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const tab = parseTab(query.tab);
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const loaded = await loadNotes(sealed, tab);

  return (
    <AppShell
      crumbs={["Care", "Family time & key work"]}
      context="Care"
      activeLabel="Family time & key work"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: gate.session.homeIds.length === 1 ? "Your home" : "Homes in scope",
      }}
    >
      <KeyWorkScreen
        summary={gate.copy.summary}
        records={loaded.ok ? loaded.data.records : []}
        figures={
          loaded.ok
            ? loaded.data.figures
            : { open: 0, thisMonth: 0, keyWork: 0, familyTime: 0, voice: 0 }
        }
        voices={loaded.ok ? loaded.data.voices : []}
        tab={tab}
        loadError={loaded.ok ? null : loaded.error}
        flash={flashMessage(query.flash)}
      />
    </AppShell>
  );
}

function parseTab(value: string | undefined): string {
  if (value === "key_work" || value === "family_time" || value === "voice" || value === "open") {
    return value;
  }
  return "all";
}

async function loadNotes(
  sealed: string | undefined,
  tab: string,
): Promise<{ ok: true; data: ListResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The key work list could not be loaded." };
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/key-work?tab=${encodeURIComponent(tab)}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return { ok: false, error: "The key work list could not be loaded." };
    return { ok: true, data: (await response.json()) as ListResponse };
  } catch {
    return { ok: false, error: "The key work list could not be loaded." };
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "signed") return "That note is signed.";
  if (value === "submitted") return "Sent for review.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
