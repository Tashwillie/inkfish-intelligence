// T-033. FR-REC-10. PDF export of a care record. DECISION-23: server-side pdfkit.

import PDFDocument from "pdfkit";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { decryptUtf8, ensureTenantFieldKeys } from "../child/public";

export type RecordPdfSource = {
  id: string;
  ref: string;
  type: string;
  status: "draft" | "submitted" | "signed";
  occurredAt: string;
  preferredName: string;
  homeName: string;
  homeId: string;
  signedAt: string | null;
  body: Record<string, unknown>;
  filename: string;
};

const careRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getRecordForPdf(
  db: RequestDb,
  context: RequestContext,
  recordId: string,
): Promise<RecordPdfSource> {
  if (!careRoles.has(context.role)) throw new AccessDeniedError();
  if (!uuidPattern.test(recordId)) throw new AccessDeniedError();
  const keys = await ensureTenantFieldKeys(db, context.tenantId);

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      type: string;
      status: string;
      occurred_at: Date;
      signed_at: Date | null;
      home_id: string;
      home_name: string;
      preferred_name_enc: Buffer;
      body: unknown;
    }>
  >`
    SELECT
      r.id::text,
      r.type,
      r.status,
      r.occurred_at,
      r.signed_at,
      r.home_id::text,
      h.name AS home_name,
      c.preferred_name_enc,
      v.body
    FROM care_record AS r
    JOIN child AS c ON c.id = r.child_id
    JOIN home AS h ON h.id = r.home_id
    LEFT JOIN record_version AS v
      ON v.record_id = r.id
     AND v.version = GREATEST(r.current_version, 1)
    WHERE r.id = ${recordId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();

  const preferredName = decryptUtf8(Buffer.from(row.preferred_name_enc), keys.dataKey);
  const ref = shortRef(row.type, row.id);
  const status = parseStatus(row.status);
  return {
    id: row.id,
    ref,
    type: row.type,
    status,
    occurredAt: row.occurred_at.toISOString(),
    preferredName,
    homeName: row.home_name,
    homeId: row.home_id,
    signedAt: row.signed_at ? row.signed_at.toISOString() : null,
    body: asBody(row.body),
    filename: `${ref.toLowerCase()}-${status}.pdf`,
  };
}

export async function buildRecordPdf(source: RecordPdfSource): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      compress: false,
      margins: { top: 56, bottom: 56, left: 56, right: 56 },
      info: {
        Title: `${source.ref} · ${labelType(source.type)}`,
        Author: "Inkfish Intelligence",
        Subject: "Care record export",
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(18).fillColor("#16323A").text("Inkfish Intelligence", { continued: false });
    doc.moveDown(0.3);
    doc.fontSize(11).fillColor("#5A6A72").text("Care record export · UK only · AI drafts, people decide");
    doc.moveDown(1);

    doc.fontSize(16).fillColor("#16323A").text(`${source.ref} · ${labelType(source.type)}`);
    doc.moveDown(0.4);
    doc.fontSize(11).fillColor("#16323A");
    line(doc, "Young person", source.preferredName);
    line(doc, "Home", source.homeName);
    line(doc, "When", formatWhen(source.occurredAt));
    line(doc, "Status", labelStatus(source.status));
    if (source.signedAt) line(doc, "Signed", formatWhen(source.signedAt));

    if (source.status !== "signed") {
      doc.moveDown(0.6);
      doc.fontSize(11).fillColor("#8A4A06").text("Draft or in review — not a signed record.");
    }

    doc.moveDown(1);
    doc.fontSize(13).fillColor("#16323A").text("Record body");
    doc.moveDown(0.4);
    doc.fontSize(11).fillColor("#16323A");

    const entries = Object.entries(source.body);
    if (entries.length === 0) {
      doc.text("No fields recorded.");
    } else {
      for (const [key, value] of entries) {
        const label = key.replaceAll("_", " ");
        const text = formatValue(value);
        if (!text) continue;
        doc.font("Helvetica-Bold").text(label, { continued: false });
        doc.font("Helvetica").fillColor("#16323A").text(text, { continued: false });
        doc.moveDown(0.5);
      }
    }

    doc.moveDown(1.5);
    doc.fontSize(9).fillColor("#5A6A72").text(
      `Exported ${formatWhen(new Date().toISOString())}. Record id ${source.id}. Do not place outside the UK without a recorded decision.`,
      { width: 480 },
    );

    doc.end();
  });
}

function line(doc: PDFKit.PDFDocument, label: string, value: string) {
  doc.font("Helvetica-Bold").text(`${label}: `, { continued: true });
  doc.font("Helvetica").text(value);
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map((item) => formatValue(item)).filter(Boolean).join(", ");
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => `${key.replaceAll("_", " ")}: ${formatValue(item)}`)
      .filter((part) => !part.endsWith(": "))
      .join("; ");
  }
  return "";
}

function labelType(type: string): string {
  if (type === "voice_of_child") return "Voice of the child";
  if (type === "physical_intervention") return "Physical intervention";
  if (type === "safeguarding_concern") return "Safeguarding concern";
  if (type === "daily_log") return "Daily log";
  if (type === "family_time") return "Family time";
  if (type === "key_work") return "Key work";
  return type.replaceAll("_", " ");
}

function labelStatus(status: RecordPdfSource["status"]): string {
  if (status === "draft") return "Draft";
  if (status === "submitted") return "In review";
  return "Signed";
}

function parseStatus(value: string): RecordPdfSource["status"] {
  if (value === "draft" || value === "submitted" || value === "signed") return value;
  return "draft";
}

function shortRef(type: string, id: string): string {
  const hex = id.replace(/-/g, "").slice(-4).toUpperCase();
  if (type === "incident") return `INC-${hex}`;
  if (type === "physical_intervention") return `PI-${hex}`;
  if (type === "missing_episode") return `MIS-${hex}`;
  if (type === "handover") return `HO-${hex}`;
  if (type === "complaint") return `CP-${hex}`;
  if (type === "safeguarding_concern") return `SG-${hex}`;
  if (type === "daily_log") return `LOG-${hex}`;
  if (type === "medication") return `MED-${hex}`;
  if (type === "key_work") return `KEY-${hex}`;
  if (type === "family_time") return `FAM-${hex}`;
  if (type === "voice_of_child") return `VOC-${hex}`;
  if (type === "health") return `HEA-${hex}`;
  if (type === "education") return `EDU-${hex}`;
  return `REC-${hex}`;
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/London",
  }).format(date);
}

function asBody(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}
