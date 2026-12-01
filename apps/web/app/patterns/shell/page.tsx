import { AiDock } from "../../../components/ai-dock";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { SideNav } from "../../../components/side-nav";

export const metadata = {
  title: "App shell · Inkfish Intelligence",
};

export default function ShellPage() {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Design system"
        title="App shell"
        description="Provider navigation is on this page. Platform, commissioner and the open AI panel are shown here."
      />
      <div className="grid grid-cols-1 items-start gap-[18px] min-[901px]:grid-cols-2">
        <Card title="Platform owner" flush>
          <div className="p-3">
            <SideNav mode="platform" activeLabel="Overview" />
          </div>
        </Card>
        <Card title="Commissioner" flush>
          <div className="p-3">
            <SideNav mode="commissioner" />
          </div>
        </Card>
      </div>
      <Card title="AI panel open" flush>
        <div className="flex justify-end p-3">
          <AiDock context="Shell" defaultOpen fixed={false} />
        </div>
      </Card>
    </main>
  );
}
