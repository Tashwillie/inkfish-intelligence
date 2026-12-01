/** T-051. FR-LMS-1. Validate imsmanifest.xml from a SCORM 1.2 or 2004 zip. */

import { unzipSync, strFromU8 } from "fflate";
import type { ScormVersion } from "./public";

export type ManifestSummary = {
  title: string | null;
  scormVersion: ScormVersion;
  moduleCount: number;
  tracksScore: boolean;
  tracksCompletion: boolean;
  entryHref: string | null;
  raw: Record<string, unknown>;
};

export class ScormValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScormValidationError";
  }
}

export function validateScormZip(zipBytes: Uint8Array): {
  summary: ManifestSummary;
  files: Record<string, Uint8Array>;
} {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zipBytes);
  } catch {
    throw new ScormValidationError("That file is not a valid zip archive.");
  }

  const manifestPath = Object.keys(files).find((path) => {
    const normalised = path.replace(/\\/g, "/").toLowerCase();
    return normalised === "imsmanifest.xml" || normalised.endsWith("/imsmanifest.xml");
  });
  if (!manifestPath) {
    throw new ScormValidationError("The zip must contain imsmanifest.xml.");
  }

  const xmlBytes = files[manifestPath];
  if (!xmlBytes || xmlBytes.byteLength === 0) {
    throw new ScormValidationError("imsmanifest.xml is empty.");
  }
  const xml = strFromU8(xmlBytes);
  const summary = parseManifest(xml);
  return { summary, files };
}

export function parseManifest(xml: string): ManifestSummary {
  if (!/<manifest[\s>]/i.test(xml)) {
    throw new ScormValidationError("imsmanifest.xml is not a SCORM manifest.");
  }

  const schemaVersion =
    attr(xml, "schemaversion") ??
    tagText(xml, "schemaversion") ??
    attr(xml, "version");
  const scormVersion = detectVersion(xml, schemaVersion);
  const title =
    firstMatch(xml, /<organization[^>]*>[\s\S]*?<title[^>]*>([^<]+)<\/title>/i)?.trim() ??
    firstMatch(xml, /<manifest[^>]*>[\s\S]*?<title[^>]*>([^<]+)<\/title>/i)?.trim() ??
    null;

  const resourceBlocks = [...xml.matchAll(/<resource\b[^>]*>/gi)].map((match) => match[0] ?? "");
  const scoResources = resourceBlocks.filter((block) => {
    const type = attrFromTag(block, "type")?.toLowerCase() ?? "";
    const scormType =
      attrFromTag(block, "adlcp:scormtype")?.toLowerCase() ??
      attrFromTag(block, "adlcp:scormType")?.toLowerCase() ??
      "";
    return type.includes("webcontent") || scormType === "sco" || scormType === "asset";
  });
  const moduleCount = Math.max(scoResources.length, resourceBlocks.length > 0 ? 1 : 0);
  if (moduleCount === 0) {
    throw new ScormValidationError("The manifest has no launchable resources.");
  }

  const entryHref =
    attrFromTag(scoResources[0] ?? resourceBlocks[0] ?? "", "href") ??
    firstMatch(xml, /href=["']([^"']+)["']/i);

  const lower = xml.toLowerCase();
  const tracksScore =
    lower.includes("cmi.core.score") ||
    lower.includes("cmi.score") ||
    lower.includes("objectivescore") ||
    lower.includes("masteryscore");
  const tracksCompletion =
    lower.includes("cmi.core.lesson_status") ||
    lower.includes("cmi.completion_status") ||
    lower.includes("completion_threshold") ||
    lower.includes("lesson_status");

  return {
    title,
    scormVersion,
    moduleCount,
    tracksScore,
    tracksCompletion,
    entryHref,
    raw: {
      schemaVersion: schemaVersion ?? null,
      resourceCount: resourceBlocks.length,
    },
  };
}

function detectVersion(xml: string, schemaVersion: string | null): ScormVersion {
  const hint = (schemaVersion ?? "").toLowerCase();
  if (hint.includes("2004") || hint.includes("cam 1.3") || hint.includes("1.3")) return "2004";
  if (hint.includes("1.2") || hint === "scorm 1.2") return "1.2";
  if (/adlcp:scormtype/i.test(xml) && !/adlcp:scormType/i.test(xml)) return "1.2";
  if (/xmlns:imsss|adlseq|adlnav/i.test(xml)) return "2004";
  if (/xmlns=["'][^"']*ims_xml/i.test(xml) || /adlcp_rootv1p2/i.test(xml)) return "1.2";
  throw new ScormValidationError("Could not tell if this package is SCORM 1.2 or 2004.");
}

function tagText(xml: string, tag: string): string | null {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, "i"));
  return match?.[1]?.trim() || null;
}

function attr(xml: string, name: string): string | null {
  const match = xml.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i"));
  return match?.[1]?.trim() || null;
}

function attrFromTag(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\b${name.replace(":", "\\:")}\\s*=\\s*["']([^"']+)["']`, "i"));
  return match?.[1]?.trim() || null;
}

function firstMatch(xml: string, pattern: RegExp): string | null {
  const match = xml.match(pattern);
  return match?.[1] ?? null;
}
