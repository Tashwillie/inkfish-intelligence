import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../components/app-shell";
import { AccessDenied } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";
import { AskScreen } from "./ask-screen";

export const metadata = { title: "Ask Inkfish AI · Inkfish Intelligence" };

export default async function AskPage() {
  const gate = await guardPage("ask");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  return (
    <AppShell
      crumbs={["Quality", "Ask Inkfish AI"]}
      context="Ask Inkfish AI"
      activeLabel="Ask Inkfish AI"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Ask",
      }}
    >
      <AskScreen summary={gate.copy.summary} />
    </AppShell>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
