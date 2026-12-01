import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { requestReg45Action } from "./actions";
import { Reg45Screen, type Reg45Draft } from "./reg45-screen";

export const metadata = { title: "Reg 45 review · Inkfish Intelligence" };

export default async function Reg45Page({
  searchParams,
}: {
  searchParams: Promise<{ homeId?: string; error?: string }>;
}) {
  const gate = await guardPage("reg45");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  const params = await searchParams;
  const homeId = params.homeId || gate.session.homeIds[0] || "";
  const store = await cookies();
  const drafts = await loadDrafts(store.get(sessionCookieName)?.value);
  return (
    <AppShell
      crumbs={["Quality", "Reg 45 review"]}
      context="Quality"
      activeLabel="Reg 44 & 45"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Quality",
      }}
    >
      <Reg45Screen
        summary="A first draft by Quality Standard. Each evidence sentence names its source records. Approve it in AI drafts."
        homeId={homeId}
        drafts={drafts.filter((item) => item.outputType === "reg45")}
        loadError={params.error ? decodeURIComponent(params.error) : null}
        requestAction={requestReg45Action}
      />
      <Card title="What this is not">
        <p className="m-0 text-ink-slate">This draft does not set a compliance status. A person still approves it.</p>
        <Button href="/ai/drafts">Open AI drafts</Button>
      </Card>
    </AppShell>
  );
}

async function loadDrafts(sealed: string | undefined): Promise<Reg45Draft[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/ai/drafts`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { drafts?: Reg45Draft[] };
    return Array.isArray(body.drafts) ? body.drafts : [];
  } catch {
    return [];
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
