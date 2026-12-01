import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BarChart } from "../../../components/bar-chart";
import { Gauge } from "../../../components/gauge";
import { LineChart } from "../../../components/line-chart";
import { Sparkline } from "../../../components/sparkline";
import ChartsPage from "./page";

describe("chart components", () => {
  it("prints every chart value as text", () => {
    const html = renderToStaticMarkup(<ChartsPage />);

    expect(html).toContain("72%");
    expect(html).toContain("64");
    expect(html).toContain("Below");
    expect(html).toContain("Under 75 is marked Below.");
    expect(html).toContain("Completed 9.");
    expect(html).toContain("Expected 10.");
    expect(html).toContain("Example readiness 72%");
    expect(html).toContain('aria-hidden="true"');
  });

  it("marks a bar under the threshold in words", () => {
    const html = renderToStaticMarkup(
      <BarChart label="Standards" bars={[{ label: "QS2", value: 64 }]} threshold={75} />,
    );

    expect(html).toContain("64");
    expect(html).toContain("Below");
    expect(html).toContain("Under 75 is marked Below.");
  });

  it("leaves a bar on the threshold unmarked", () => {
    const html = renderToStaticMarkup(
      <BarChart label="Standards" bars={[{ label: "QS4", value: 75 }]} threshold={75} />,
    );

    expect(html).not.toContain(">Below<");
  });

  it("states the latest line value and the target", () => {
    const html = renderToStaticMarkup(<LineChart label="Records this week" actual={[4, 9]} target={10} />);

    expect(html).toContain("Records this week. Actual 9. Target 10.");
    expect(html).toContain("Point 2: Actual 9. Target 10");
  });

  it("draws a sparkline without replacing the figure", () => {
    const html = renderToStaticMarkup(<Sparkline values={[1, 2, 3]} />);

    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("1, 2, 3");
  });

  it("names the gauge figure", () => {
    const html = renderToStaticMarkup(<Gauge label="Example readiness" value={72} />);

    expect(html).toContain("72%");
    expect(html).toContain('aria-label="Example readiness 72%"');
  });
});
