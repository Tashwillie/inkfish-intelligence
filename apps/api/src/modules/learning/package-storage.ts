/** T-051. Local/S3-compatible package storage and short-lived signed delivery URLs. */

import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// DECISION: until CloudFront is wired in deploy, store under a local root and
// mint HMAC-signed API URLs. Same interface can swap to S3 + CloudFront later.

const defaultRoot = path.resolve(process.cwd(), ".data", "scorm");

export function storageRoot(): string {
  return process.env.SCORM_STORAGE_ROOT?.trim() || defaultRoot;
}

export async function storePackageFiles(
  prefix: string,
  files: Record<string, Uint8Array>,
): Promise<void> {
  const root = path.join(storageRoot(), ...prefix.split("/").filter(Boolean));
  for (const [relative, bytes] of Object.entries(files)) {
    const normalised = relative.replace(/\\/g, "/").replace(/^\/+/, "");
    if (!normalised || normalised.includes("..")) continue;
    const target = path.join(root, ...normalised.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }
}

export async function readPackageFile(prefix: string, relativePath: string): Promise<Buffer | null> {
  const normalised = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalised || normalised.includes("..")) return null;
  const target = path.join(storageRoot(), ...prefix.split("/").filter(Boolean), ...normalised.split("/"));
  try {
    return await readFile(target);
  } catch {
    return null;
  }
}

export function signPackageDelivery(input: {
  packageId: string;
  tenantId: string;
  expiresAtUnix: number;
}): string {
  const payload = `${input.packageId}.${input.tenantId}.${input.expiresAtUnix}`;
  return createHmac("sha256", signingSecret()).update(payload).digest("base64url");
}

export function verifyPackageDelivery(input: {
  packageId: string;
  tenantId: string;
  expiresAtUnix: number;
  token: string;
}): boolean {
  if (input.expiresAtUnix * 1000 < Date.now()) return false;
  const expected = signPackageDelivery({
    packageId: input.packageId,
    tenantId: input.tenantId,
    expiresAtUnix: input.expiresAtUnix,
  });
  const left = Buffer.from(expected);
  const right = Buffer.from(input.token);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function signingSecret(): string {
  const configured = process.env.SCORM_SIGNING_SECRET?.trim() || process.env.WEBHOOK_SIGNING_SECRET?.trim();
  return configured && configured.length >= 8 ? configured : "inkfish-local-scorm-signing";
}
