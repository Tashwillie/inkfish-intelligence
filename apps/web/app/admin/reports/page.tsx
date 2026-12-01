import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";

export const metadata = { title: "Reports · Inkfish Intelligence" };

export default async function ReportsPage() {
  const gate = await guardPage("reports");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  return (
    <AppShell
      crumbs={["Admin", "Reports"]}
      context="Admin"
      activeLabel="Reports"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Reports",
      }}
    >
      <main className="flex flex-col gap-[18px]">
        <PageHeader
          eyebrow="Admin"
          title="Reports"
          description="One-click exports. The readiness PDF is counts only. It does not include children's names."
        />
        <Card title="Ofsted readiness">
          <p className="m-0 text-ink-slate">Latest red, amber and green counts for each Quality Standard.</p>
          <Button href="/admin/reports/readiness">Download PDF</Button>
        </Card>
        <Card title="Care records">
          <p className="m-0 text-ink-slate">A single signed record can be exported from that record.</p>
          <Button href="/young-people">Young people</Button>
        </Card>
      </main>
    </AppShell>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return first.slice(0, 2).toUpperCase() || "??";
  return `${first[0] ?? ""}${(parts[1] ?? "")[0] ?? ""}`.toUpperCase();
}
