"use client";

import { useEffect, useState, type RefObject } from "react";
import type ApexCharts from "apexcharts";
import type { ApexOptions } from "apexcharts";

export type ChartColours = {
  line: string;
  accent: string;
  grid: string;
  deep: string;
  slate: string;
  white: string;
  font: string;
};

// Fallbacks match design/tokens/tokens.css so the first paint uses the same colours.
const fallback: ChartColours = {
  line: "#00353F",
  accent: "#F79520",
  grid: "#E6EFF3",
  deep: "#16323A",
  slate: "#5A6A72",
  white: "#FFFFFF",
  font: "Helvetica Neue, Helvetica, Arial, sans-serif",
};

export function useChartColours() {
  const [colours, setColours] = useState(fallback);

  useEffect(() => {
    const styles = getComputedStyle(document.documentElement);
    const read = (name: string, value: string) => styles.getPropertyValue(name).trim() || value;
    setColours({
      line: read("--chart-line", fallback.line),
      accent: read("--chart-accent", fallback.accent),
      grid: read("--chart-grid", fallback.grid),
      deep: read("--ink-deep", fallback.deep),
      slate: read("--ink-slate", fallback.slate),
      white: read("--white", fallback.white),
      font: read("--font-sans", fallback.font),
    });
  }, []);

  return colours;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return reduced;
}

export function chartFrame(height: number, colours: ChartColours, reduced: boolean): ApexOptions["chart"] {
  return {
    height,
    fontFamily: colours.font,
    toolbar: { show: false },
    zoom: { enabled: false },
    parentHeightOffset: 0,
    animations: reduced ? { enabled: false } : { enabled: true, speed: 450, easing: "easeout" },
  };
}

export function useApexChart(node: RefObject<HTMLDivElement | null>, options: ApexOptions | null) {
  useEffect(() => {
    const element = node.current;
    if (!element || !options) return;

    let chart: ApexCharts | null = null;
    let active = true;

    void import("apexcharts")
      .then(({ default: Apex }) => {
        if (!active) return;
        chart = new Apex(element, options);
        void chart.render();
      })
      .catch((error: unknown) => {
        console.error(error);
      });

    return () => {
      active = false;
      chart?.destroy();
    };
  }, [node, options]);
}
