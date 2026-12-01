import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProgressBar } from "../../../components/progress-bar";
import { StatusChip } from "../../../components/status-chip";
import StatesPage from "./page";

describe("states gallery", () => {
  it("shows the empty, error and status wording", () => {
    const html = renderToStaticMarkup(<StatesPage />);

    expect(html).toContain("No logs yet today");
    expect(html).toContain("There is a problem: 2 fields need your attention.");
    expect(html).toContain("We could not load incidents. Your records are safe. Reference: [ID]");
    expect(html).toContain("A word and a dot, never colour alone");
    expect(html).toContain("aria-invalid");
    expect(html).toContain("Shift records signed");
    expect(html).toContain("40%");
  });

  it("prints the progress value as text", () => {
    const html = renderToStaticMarkup(<ProgressBar label="Shift records signed" value={40} />);

    expect(html).toContain("40%");
    expect(html).toContain('aria-valuenow="40"');
  });

  it("pairs a status colour with a word", () => {
    const html = renderToStaticMarkup(<StatusChip tone="red">Overdue</StatusChip>);

    expect(html).toContain("Overdue");
    expect(html).toContain("aria-hidden");
  });
});
