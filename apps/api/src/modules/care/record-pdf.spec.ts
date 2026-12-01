import { describe, expect, it } from "vitest";
import { buildRecordPdf, type RecordPdfSource } from "./record-pdf";

describe("buildRecordPdf", () => {
  it("returns a PDF buffer with a draft watermark line for unsigned records", async () => {
    const source: RecordPdfSource = {
      id: "00000000-0000-4000-8000-000000000732",
      ref: "INC-0732",
      type: "incident",
      status: "submitted",
      occurredAt: "2026-11-18T07:10:00.000Z",
      preferredName: "Jamie",
      homeName: "Example House",
      homeId: "00000000-0000-4000-8000-000000000101",
      signedAt: null,
      body: {
        what_happened: "Jamie left by the front door and returned unharmed.",
        severity: "high",
      },
      filename: "inc-0732-submitted.pdf",
    };

    const buffer = await buildRecordPdf(source);
    expect(buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    const text = extractPdfText(buffer);
    expect(text).toContain("INC-0732");
    expect(text).toContain("Draft or in review");
    expect(text).not.toContain("Compass House");
  });

  it("omits the draft line for a signed record", async () => {
    const source: RecordPdfSource = {
      id: "00000000-0000-4000-8000-000000000733",
      ref: "KEY-0733",
      type: "key_work",
      status: "signed",
      occurredAt: "2026-11-17T16:00:00.000Z",
      preferredName: "Alex",
      homeName: "Example House",
      homeId: "00000000-0000-4000-8000-000000000101",
      signedAt: "2026-11-17T18:00:00.000Z",
      body: { what_happened: "Talked about school." },
      filename: "key-0733-signed.pdf",
    };

    const buffer = await buildRecordPdf(source);
    const text = extractPdfText(buffer);
    expect(text).toContain("KEY-0733");
    expect(text).not.toContain("Draft or in review");
  });
});

/** Decode hex strings from an uncompressed pdfkit content stream. */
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
