import { AccessDenied, WorkSurface } from "../../components/work-surface";
import { guardPage } from "../../lib/page-guard";

export const metadata = { title: "Group overview · Inkfish Intelligence" };

export default async function GroupPage() {
  const gate = await guardPage("group");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;
  return (
    <WorkSurface title={gate.copy.title} summary={gate.copy.summary} roleLabel={gate.roleLabel} name={gate.session.name} />
  );
}
