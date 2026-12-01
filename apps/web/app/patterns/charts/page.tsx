import { BarChart } from "../../../components/bar-chart";
import { Card } from "../../../components/card";
import { Gauge } from "../../../components/gauge";
import { KeyFigures } from "../../../components/key-figures";
import { LineChart } from "../../../components/line-chart";
import { PageHeader } from "../../../components/page-header";

export const metadata = {
  title: "Charts · Inkfish Intelligence",
};

const standards = [
  { label: "QS1", value: 88 },
  { label: "QS2", value: 64 },
  { label: "QS3", value: 91 },
  { label: "QS4", value: 80 },
  { label: "QS5", value: 77 },
  { label: "QS6", value: 70 },
  { label: "QS7", value: 84 },
];

export default function ChartsPage() {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="Design system"
        title="Charts"
        description="Sparklines, bars, lines and gauges. Each one prints its value as text."
      />

      <KeyFigures
        figures={[
          {
            label: "Readiness",
            value: "72%",
            note: "+4 points",
            tone: "green",
            sparkline: [40, 48, 55, 61, 66, 72],
          },
          {
            label: "Open actions",
            value: "3",
            note: "1 overdue",
            tone: "amber",
            sparkline: [1, 2, 2, 4, 5, 3],
            sparklineTone: "accent",
          },
          { label: "Records today", value: "5", note: "On track", tone: "green" },
          { label: "Signed", value: "6", note: "This shift" },
        ]}
      />

      <div className="grid grid-cols-1 items-start gap-[18px] min-[901px]:grid-cols-2">
        <Card title="Evidence by quality standard">
          <BarChart label="Evidence by quality standard" bars={standards} threshold={75} />
        </Card>
        <Card title="Records this week">
          <LineChart
            label="Records this week"
            actual={[4, 6, 5, 8, 7, 9]}
            target={10}
            categories={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]}
            actualName="Completed"
            targetName="Expected"
          />
        </Card>
        <Card title="Readiness">
          <div className="flex justify-center">
            <Gauge label="Example readiness" value={72} />
          </div>
        </Card>
      </div>
    </main>
  );
}
