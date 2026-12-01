/** T-054. FR-LMS-6. Qualification evidence stays on the API host. No external file host. */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const defaultRoot = path.resolve(process.cwd(), ".data", "qualifications");
const maxBytes = 5 * 1024 * 1024;

const extensions = new Map<string, string>([
  ["application/pdf", ".pdf"],
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
]);

export class QualificationFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QualificationFileError";
  }
}

export function evidenceRoot(): string {
  return process.env.QUALIFICATION_EVIDENCE_ROOT?.trim() || defaultRoot;
}

export async function storeQualificationEvidence(input: {
  tenantId: string;
  qualificationId: string;
  contentType: string;
  bytes: Uint8Array;
}): Promise<string> {
  const extension = extensions.get(input.contentType);
  if (!extension) {
    throw new QualificationFileError("Upload a PDF, JPEG or PNG.");
  }
  if (input.bytes.byteLength === 0 || input.bytes.byteLength > maxBytes) {
    throw new QualificationFileError("That file must be between 1 byte and 5 MB.");
  }
  const relative = `${input.tenantId}/${input.qualificationId}${extension}`;
  const target = resolveEvidencePath(relative);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, input.bytes);
  return relative;
}

export async function readQualificationEvidence(
  relative: string,
): Promise<{ bytes: Buffer; contentType: string; downloadName: string } | null> {
  const target = resolveEvidencePath(relative);
  const extension = path.extname(target);
  const contentType = contentTypeFor(extension);
  if (!contentType) return null;
  try {
    const bytes = await readFile(target);
    return { bytes, contentType, downloadName: `qualification-evidence${extension}` };
  } catch {
    return null;
  }
}

function contentTypeFor(extension: string): string | null {
  if (extension === ".pdf") return "application/pdf";
  if (extension === ".jpg") return "image/jpeg";
  if (extension === ".png") return "image/png";
  return null;
}

function resolveEvidencePath(relative: string): string {
  const normalised = relative.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalised || normalised.includes("..")) {
    throw new QualificationFileError("That evidence file could not be read.");
  }
  const root = evidenceRoot();
  const target = path.resolve(root, ...normalised.split("/"));
  if (!target.startsWith(path.resolve(root) + path.sep)) {
    throw new QualificationFileError("That evidence file could not be read.");
  }
  return target;
}
