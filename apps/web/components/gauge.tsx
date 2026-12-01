"use client";

import { useMemo, useRef } from "react";
import type { ApexOptions } from "apexcharts";
import { formatChartValue } from "./chart-format";
import { chartFrame, useApexChart, useChartColours, useReducedMotion } from "./use-apex-chart";

export function Gauge({ label, value }: { label: string; value: number }) {
  const node = useRef<HTMLDivElement>(null);
  const colours = useChartColours();
  const reduced = useReducedMotion();
  const safe = Math.min(100, Math.max(0, value));
  const shown = formatChartValue(Math.round(safe));
  const options = useMemo<ApexOptions>(
    () => ({
      chart: { ...chartFrame(220, colours, reduced), type: "gauge" },
      series: [Number(shown)],
      labels: [label],
      colors: [colours.accent],
      fill: { type: "solid" },
      stroke: { lineCap: "butt" },
      plotOptions: {
        radialBar: {
          startAngle: -90,
          endAngle: 90,
          hollow: { size: "64%" },
          track: {
            background: colours.grid,
            strokeWidth: "100%",
            margin: 0,
          },
          dataLabels: {
            name: { show: false },
            value: {
              show: true,
              offsetY: 4,
              fontSize: "34px",
              fontWeight: 700,
              color: colours.deep,
              fontFamily: colours.font,
              formatter: () => `${shown}%`,
            },
          },
        },
      },
    }),
    [colours, reduced, label, shown],
  );

  useApexChart(node, options);

  return (
    <div className="relative mx-auto w-full max-w-[280px]" role="img" aria-label={`${label} ${shown}%`}>
      <div ref={node} />
      <p className="sr-only">{shown}%</p>
    </div>
  );
}
