// T-077. FR-AI-1 / DECISION-23. One-click readiness PDF. Counts only. No child names.

import PDFDocument from "pdfkit";
import type { StandardRollup } from "./readiness";

export function buildReadinessPdf(standards: readonly StandardRollup[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, compress: false });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.fontSize(18).text("Ofsted readiness");
    doc.moveDown(0.5);
    doc.fontSize(11).text("Counts from the latest rule results. This is not an AI decision.");
    doc.moveDown();
    for (const standard of standards) {
      doc.fontSize(12).text(`${standard.code} ${standard.title}`);
      doc.fontSize(11).text(`Status ${standard.status}. Red ${standard.red}. Amber ${standard.amber}. Green ${standard.green}.`);
      doc.moveDown(0.4);
    }
    doc.end();
  });
}
