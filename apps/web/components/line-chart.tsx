"use client";

import { useMemo, useRef } from "react";
import type { ApexOptions } from "apexcharts";
import { formatAxisValue, formatChartValue } from "./chart-format";
import { chartFrame, useApexChart, useChartColours, useReducedMotion } from "./use-apex-chart";

export function LineChart({
  label,
  actual,
  target,
  categories,
  actualName = "Actual",
  targetName = "Target",
}: {
  label: string;
  actual: readonly number[];
  target?: number | readonly number[];
  categories?: readonly string[];
  actualName?: string;
  targetName?: string;
}) {
  const node = useRef<HTMLDivElement>(null);
  const colours = useChartColours();
  const reduced = useReducedMotion();
  const actualKey = actual.join(",");
  const targetKey = target === undefined ? "" : typeof target === "number" ? `n:${target}` : `a:${target.join(",")}`;
  const categoryKey = categories?.join(",") ?? "";
  const options = useMemo<ApexOptions | null>(() => {
    if (actualKey.length === 0) return null;
    const actualValues = actualKey.split(",").map(Number);
    const targetSeries =
      targetKey === ""
        ? []
        : targetKey.startsWith("n:")
          ? actualValues.map(() => Number(targetKey.slice(2)))
          : targetKey.slice(2).split(",").map(Number);
    const hasTarget = targetSeries.length > 0;
    const compared = [...actualValues, ...targetSeries];
    const min = Math.min(...compared);
    const max = Math.max(...compared);
    const yMin = min >= 0 ? 0 : min;
    const span = Math.max(max - yMin, 1);
    const step = span <= 12 ? 2 : span <= 50 ? 5 : 10;
    const yMax = Math.ceil((max + span * 0.08) / step) * step;
    const names =
      categoryKey.length > 0 ? categoryKey.split(",") : actualValues.map((_, index) => `Point ${index + 1}`);

    return {
      chart: { ...chartFrame(260, colours, reduced), type: "area" },
      series: hasTarget
        ? [
            { name: actualName, data: actualValues },
            { name: targetName, data: targetSeries },
          ]
        : [{ name: actualName, data: actualValues }],
      colors: hasTarget ? [colours.line, colours.accent] : [colours.line],
      stroke: {
        curve: "smooth",
        width: hasTarget ? [2.5, 2] : 2.5,
        dashArray: hasTarget ? [0, 6] : 0,
      },
      fill: { type: "solid", opacity: hasTarget ? [0.16, 0] : 0.16 },
      markers: {
        size: hasTarget ? [4, 0] : 4,
        strokeWidth: 2,
        strokeColors: colours.white,
        hover: { sizeOffset: 2 },
      },
      dataLabels: { enabled: false },
      grid: { borderColor: colours.grid, strokeDashArray: 0, padding: { right: 16 } },
      xaxis: {
        categories: names,
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: {
          style: { colors: colours.slate, fontSize: "11px", fontFamily: colours.font },
        },
      },
      yaxis: {
        min: yMin,
        max: yMax,
        tickAmount: Math.max(1, Math.round((yMax - yMin) / step)),
        labels: {
          style: { colors: colours.slate, fontSize: "11px", fontFamily: colours.font },
          formatter: (value: number) => formatAxisValue(Number(value)),
        },
      },
      legend: {
        show: hasTarget,
        position: "bottom",
        fontFamily: colours.font,
        fontSize: "12.5px",
        labels: { colors: colours.slate },
      },
      tooltip: {
        shared: true,
        theme: "light",
        y: { formatter: (value: number) => formatChartValue(Number(value)) },
      },
    };
  }, [actualKey, targetKey, categoryKey, actualName, targetName, colours, reduced]);

  useApexChart(node, options);

  if (actual.length === 0) {
    return <p className="m-0 text-[length:var(--text-small)] text-ink-slate">No figures yet</p>;
  }

  const targetSeries = target === undefined ? [] : typeof target === "number" ? actual.map(() => target) : [...target];
  const latest = actual[actual.length - 1] ?? 0;
  const targetLatest = targetSeries.at(-1);

  return (
    <figure className="m-0 flex flex-col gap-3">
      <div ref={node} aria-hidden="true" />
      <figcaption className="text-[length:var(--text-small)] text-ink-slate">
        {label}. {actualName} {formatChartValue(latest)}.
        {targetLatest === undefined ? "" : ` ${targetName} ${formatChartValue(targetLatest)}.`}
      </figcaption>
      <ul className="sr-only">
        {actual.map((value, index) => (
          <li key={categories?.[index] ?? index}>
            {categories?.[index] ?? `Point ${index + 1}`}: {actualName} {formatChartValue(value)}
            {targetSeries[index] === undefined ? "" : `. ${targetName} ${formatChartValue(targetSeries[index])}`}
          </li>
        ))}
      </ul>
    </figure>
  );
}
