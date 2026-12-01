"use client";

import { useMemo, useRef } from "react";
import type { ApexOptions } from "apexcharts";
import { formatChartValue } from "./chart-format";
import { chartFrame, useApexChart, useChartColours, useReducedMotion } from "./use-apex-chart";

export type BarPoint = {
  label: string;
  value: number;
};

export function BarChart({
  label,
  bars,
  threshold,
  max = 100,
}: {
  label: string;
  bars: readonly BarPoint[];
  threshold?: number;
  max?: number;
}) {
  const node = useRef<HTMLDivElement>(null);
  const colours = useChartColours();
  const reduced = useReducedMotion();
  const signature = bars.map((bar) => `${bar.label}:${bar.value}`).join("|");
  const ceiling = max > 0 ? max : 1;
  const options = useMemo<ApexOptions | null>(() => {
    if (signature.length === 0) return null;
    const points = signature.split("|").map((part) => {
      const splitAt = part.lastIndexOf(":");
      return { label: part.slice(0, splitAt), value: Number(part.slice(splitAt + 1)) };
    });
    return {
      chart: { ...chartFrame(260, colours, reduced), type: "bar" },
      series: [{ name: label, data: points.map((bar) => bar.value) }],
      colors: points.map((bar) =>
        threshold !== undefined && bar.value < threshold ? colours.accent : colours.line,
      ),
      plotOptions: {
        bar: {
          borderRadius: 2,
          columnWidth: "52%",
          distributed: true,
          dataLabels: { position: "top" },
        },
      },
      dataLabels: {
        enabled: true,
        offsetY: -20,
        formatter: (value: number) => formatChartValue(Number(value)),
        style: {
          fontSize: "12px",
          fontWeight: 700,
          colors: signature.split("|").map(() => colours.deep),
        },
      },
      legend: { show: false },
      grid: {
        borderColor: colours.grid,
        strokeDashArray: 0,
        padding: { top: 16 },
      },
      xaxis: {
        categories: signature.split("|").map((part) => part.slice(0, part.lastIndexOf(":"))),
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: {
          style: { colors: colours.slate, fontSize: "11px", fontFamily: colours.font },
        },
      },
      yaxis: {
        min: 0,
        max: ceiling,
        tickAmount: 4,
        labels: {
          style: { colors: colours.slate, fontSize: "11px", fontFamily: colours.font },
          formatter: (value: number) => formatChartValue(Number(value)),
        },
      },
      tooltip: {
        theme: "light",
        y: {
          formatter: (value: number) => {
            const shown = formatChartValue(Number(value));
            if (threshold !== undefined && Number(value) < threshold) {
              return `${shown}, below ${formatChartValue(threshold)}`;
            }
            return shown;
          },
        },
      },
    };
  }, [signature, label, threshold, ceiling, colours, reduced]);

  useApexChart(node, options);

  if (bars.length === 0) {
    return <p className="m-0 text-[length:var(--text-small)] text-ink-slate">No figures yet</p>;
  }

  const below = threshold === undefined ? [] : bars.filter((bar) => bar.value < threshold);
  const caption =
    threshold === undefined
      ? label
      : `${label}. Under ${formatChartValue(threshold)} is marked Below.${
          below.length === 0 ? "" : ` ${below.map((bar) => `${bar.label} ${formatChartValue(bar.value)}`).join(", ")}.`
        }`;

  return (
    <figure className="m-0 flex flex-col gap-3">
      <div ref={node} aria-hidden="true" />
      <ul className="sr-only">
        {bars.map((bar) => (
          <li key={bar.label}>
            {bar.label} {formatChartValue(bar.value)}
            {threshold !== undefined && bar.value < threshold ? ", below the threshold" : ""}
          </li>
        ))}
      </ul>
      <figcaption className="text-[length:var(--text-small)] text-ink-slate">{caption}</figcaption>
    </figure>
  );
}
