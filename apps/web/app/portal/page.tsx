import { AccessDenied, WorkSurface } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";

export const metadata = { title: "Commissioner overview · Inkfish Intelligence" };

export default async function PortalPage() {
  const gate = await guardPage("portal");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  return (
    <WorkSurface title={gate.copy.title} summary={gate.copy.summary} roleLabel={gate.roleLabel} name={gate.session.name} />
  );
}
