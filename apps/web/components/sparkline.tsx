"use client";

import { useMemo, useRef } from "react";
import type { ApexOptions } from "apexcharts";
import { chartFrame, useApexChart, useChartColours, useReducedMotion } from "./use-apex-chart";

export function Sparkline({
  values,
  tone = "line",
}: {
  values: readonly number[];
  tone?: "line" | "accent";
}) {
  const node = useRef<HTMLDivElement>(null);
  const colours = useChartColours();
  const reduced = useReducedMotion();
  const series = values.join(",");
  const options = useMemo<ApexOptions | null>(() => {
    if (series.length === 0) return null;
    return {
      chart: {
        ...chartFrame(24, colours, reduced),
        type: "area",
        width: 60,
        sparkline: { enabled: true },
      },
      series: [{ data: series.split(",").map(Number) }],
      colors: [tone === "accent" ? colours.accent : colours.line],
      stroke: { curve: "smooth", width: 1.75 },
      fill: { type: "solid", opacity: 0.2 },
      tooltip: { enabled: false },
    };
  }, [series, tone, colours, reduced]);

  useApexChart(node, options);
  if (values.length === 0) return null;

  return <div ref={node} aria-hidden="true" className="h-6 w-[60px]" />;
}
