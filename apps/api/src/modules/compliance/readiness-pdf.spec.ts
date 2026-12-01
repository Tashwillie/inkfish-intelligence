import { describe, expect, it } from "vitest";
import { buildReadinessPdf } from "./readiness-pdf";

function extractPdfText(buffer: Buffer): string {
  const raw = buffer.toString("latin1");
  const parts: string[] = [];
  for (const match of raw.matchAll(/<([0-9a-fA-F]+)>/g)) {
    const hex = match[1];
    if (!hex || hex.length % 2 !== 0) continue;
    let decoded = "";
    for (let i = 0; i < hex.length; i += 2) {
      decoded += String.fromCharCode(Number.parseInt(hex.slice(i, i + 2), 16));
    }
    parts.push(decoded);
  }
  return parts.join("");
}

describe("readiness pdf", () => {
  it("is a PDF of counts and does not include a child name", async () => {
    const pdf = await buildReadinessPdf([
      { code: "QS1", title: "Quality and purpose of care", status: "red", red: 1, amber: 0, green: 2 },
    ]);
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    const text = extractPdfText(pdf);
    expect(text).toContain("QS1");
    expect(text).not.toContain("Avery");
  });
});
