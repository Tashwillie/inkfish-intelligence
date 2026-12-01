// T-051. FR-LMS-1 / FR-LMS-3. Course catalogue and SCORM package upload.

import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { courseCategories, type CourseCategory, type ScormVersion } from "./public";
import { readPackageFile, signPackageDelivery, storePackageFiles, verifyPackageDelivery } from "./package-storage";
import { ScormValidationError, validateScormZip, type ManifestSummary } from "./scorm-manifest";

export { ScormValidationError };

export type CoursePackageSummary = {
  id: string;
  scormVersion: ScormVersion;
  s3Prefix: string;
  validatedAt: string | null;
  moduleCount: number;
  tracksScore: boolean;
  tracksCompletion: boolean;
  title: string | null;
};

export type CourseRow = {
  id: string;
  title: string;
  category: CourseCategory;
  mandatoryForRoles: readonly string[];
  refresherMonths: number | null;
  provider: string | null;
  status: string;
  createdAt: string;
  packages: readonly CoursePackageSummary[];
};

export type CourseCatalogue = {
  courses: readonly CourseRow[];
  figures: {
    total: number;
    live: number;
    draft: number;
    withPackage: number;
  };
};

export type CreateCourseInput = {
  title: string;
  category: string;
  mandatoryForRoles?: readonly string[];
  refresherMonths?: number | null;
  provider?: string | null;
  status?: string;
};

export type UploadPackageResult = {
  courseId: string;
  package: CoursePackageSummary;
  validation: ManifestSummary;
};

export type LaunchUrl = {
  packageId: string;
  launchPath: string;
  url: string;
  expiresAt: string;
  entryHref: string | null;
};

const managerRoles = new Set(["registered_manager", "responsible_individual", "tenant_admin"]);
const catalogueRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
  "tenant_admin",
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const maxZipBytes = 80 * 1024 * 1024;

export class CourseValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CourseValidationError";
  }
}

export async function listCourses(db: RequestDb, context: RequestContext): Promise<CourseCatalogue> {
  assertManager(context);
  const courses = await db.$queryRaw<
    Array<{
      id: string;
      title: string;
      category: string;
      mandatory_for_roles: string[] | null;
      refresher_months: number | null;
      provider: string | null;
      status: string;
      created_at: Date;
    }>
  >`
    SELECT id::text, title, category, mandatory_for_roles, refresher_months, provider, status, created_at
    FROM course
    ORDER BY title, id
  `;
  const packages = await db.$queryRaw<
    Array<{
      id: string;
      course_id: string;
      scorm_version: string;
      s3_prefix: string;
      validated_at: Date | null;
      manifest: unknown;
    }>
  >`
    SELECT id::text, course_id::text, scorm_version, s3_prefix, validated_at, manifest
    FROM course_package
    ORDER BY validated_at DESC NULLS LAST, id
  `;
  const byCourse = new Map<string, CoursePackageSummary[]>();
  for (const row of packages) {
    const list = byCourse.get(row.course_id) ?? [];
    list.push(toPackageSummary(row));
    byCourse.set(row.course_id, list);
  }
  const rows: CourseRow[] = courses.map((course) => ({
    id: course.id,
    title: course.title,
    category: course.category as CourseCategory,
    mandatoryForRoles: course.mandatory_for_roles ?? [],
    refresherMonths: course.refresher_months,
    provider: course.provider,
    status: course.status,
    createdAt: course.created_at.toISOString(),
    packages: byCourse.get(course.id) ?? [],
  }));
  return {
    courses: rows,
    figures: {
      total: rows.length,
      live: rows.filter((row) => row.status === "active").length,
      draft: rows.filter((row) => row.status === "draft").length,
      withPackage: rows.filter((row) => row.packages.length > 0).length,
    },
  };
}

export async function createCourse(
  db: RequestDb,
  context: RequestContext,
  input: CreateCourseInput,
): Promise<CourseRow> {
  assertManager(context);
  const title = input.title.trim();
  if (title.length < 2 || title.length > 200) {
    throw new CourseValidationError("Give the course a title between 2 and 200 characters.");
  }
  if (!courseCategories.includes(input.category as CourseCategory)) {
    throw new CourseValidationError("Choose a course category.");
  }
  const status = input.status === "draft" || input.status === "retired" ? input.status : "active";
  const roles = (input.mandatoryForRoles ?? []).map((role) => role.trim()).filter(Boolean);
  const refresher =
    input.refresherMonths === undefined || input.refresherMonths === null
      ? null
      : Number(input.refresherMonths);
  if (refresher !== null && (!Number.isInteger(refresher) || refresher < 1 || refresher > 120)) {
    throw new CourseValidationError("Refresher months must be between 1 and 120.");
  }
  const provider = input.provider?.trim() || null;
  const id = randomUUID();
  const rolesSql =
    roles.length > 0 ? Prisma.sql`ARRAY[${Prisma.join(roles)}]::text[]` : Prisma.sql`'{}'::text[]`;
  await db.$executeRaw`
    INSERT INTO course (
      id, tenant_id, title, category, mandatory_for_roles, refresher_months, provider, status, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${title},
      ${input.category},
      ${rolesSql},
      ${refresher},
      ${provider},
      ${status},
      ${context.userId}::uuid
    )
  `;
  const catalogue = await listCourses(db, context);
  const created = catalogue.courses.find((row) => row.id === id);
  if (!created) throw new AccessDeniedError();
  return created;
}

export async function uploadCoursePackage(
  db: RequestDb,
  context: RequestContext,
  courseId: string,
  input: { zip: Uint8Array; fileName?: string },
): Promise<UploadPackageResult> {
  assertManager(context);
  if (!uuidPattern.test(courseId)) throw new AccessDeniedError();
  if (!input.zip || input.zip.byteLength === 0) {
    throw new CourseValidationError("Choose a SCORM zip to upload.");
  }
  if (input.zip.byteLength > maxZipBytes) {
    throw new CourseValidationError("That package is larger than the 80 MB upload limit for now.");
  }

  const course = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text FROM course WHERE id = ${courseId.toLowerCase()}::uuid LIMIT 1
  `;
  if (!course[0]) throw new AccessDeniedError();

  const { summary, files } = validateScormZip(input.zip);
  const packageId = randomUUID();
  const prefix = `tenants/${context.tenantId}/courses/${courseId}/packages/${packageId}`;
  await storePackageFiles(prefix, files);

  const manifestJson = JSON.stringify({
    title: summary.title,
    scormVersion: summary.scormVersion,
    moduleCount: summary.moduleCount,
    tracksScore: summary.tracksScore,
    tracksCompletion: summary.tracksCompletion,
    entryHref: summary.entryHref,
    fileName: input.fileName ?? null,
    raw: summary.raw,
  });

  await db.$executeRaw`
    INSERT INTO course_package (
      id, tenant_id, course_id, scorm_version, manifest, s3_prefix, validated_at, created_by
    ) VALUES (
      ${packageId}::uuid,
      ${context.tenantId}::uuid,
      ${courseId.toLowerCase()}::uuid,
      ${summary.scormVersion},
      ${manifestJson}::jsonb,
      ${prefix},
      now(),
      ${context.userId}::uuid
    )
  `;

  const rows = await db.$queryRaw<
    Array<{
      id: string;
      course_id: string;
      scorm_version: string;
      s3_prefix: string;
      validated_at: Date | null;
      manifest: unknown;
    }>
  >`
    SELECT id::text, course_id::text, scorm_version, s3_prefix, validated_at, manifest
    FROM course_package
    WHERE id = ${packageId}::uuid
    LIMIT 1
  `;
  const saved = rows[0];
  if (!saved) throw new AccessDeniedError();
  return {
    courseId,
    package: toPackageSummary(saved),
    validation: summary,
  };
}

export async function createLaunchUrl(
  db: RequestDb,
  context: RequestContext,
  packageId: string,
  apiPublicBase: string,
): Promise<LaunchUrl> {
  // Learners need signed URLs to play packages; managers use the same path for launch tests.
  if (!catalogueRoles.has(context.role)) throw new AccessDeniedError();
  if (!uuidPattern.test(packageId)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<
    Array<{ id: string; s3_prefix: string; manifest: unknown }>
  >`
    SELECT id::text, s3_prefix, manifest
    FROM course_package
    WHERE id = ${packageId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  const expiresAtUnix = Math.floor(Date.now() / 1000) + 60 * 30;
  const token = signPackageDelivery({
    packageId: row.id,
    tenantId: context.tenantId,
    expiresAtUnix,
  });
  const entryHref = manifestEntry(row.manifest) || "index.html";
  const launchPath = `/courses/packages/${row.id}/files/${entryHref.replace(/^\/+/, "")}`;
  const query = new URLSearchParams({
    exp: String(expiresAtUnix),
    token,
    tenantId: context.tenantId,
  });
  const url = `${apiPublicBase.replace(/\/$/, "")}${launchPath}?${query.toString()}`;
  return {
    packageId: row.id,
    launchPath,
    url,
    expiresAt: new Date(expiresAtUnix * 1000).toISOString(),
    entryHref,
  };
}

export async function readSignedPackageFile(input: {
  packageId: string;
  tenantId: string;
  relativePath: string;
  exp: string;
  token: string;
  loadPrefix: (packageId: string) => Promise<string | null>;
}): Promise<{ bytes: Buffer; contentType: string } | null> {
  const expiresAtUnix = Number(input.exp);
  if (!Number.isFinite(expiresAtUnix)) return null;
  if (
    !verifyPackageDelivery({
      packageId: input.packageId,
      tenantId: input.tenantId,
      expiresAtUnix,
      token: input.token,
    })
  ) {
    return null;
  }
  const prefix = await input.loadPrefix(input.packageId);
  if (!prefix) return null;
  const bytes = await readPackageFile(prefix, input.relativePath);
  if (!bytes) return null;
  return { bytes, contentType: contentTypeFor(input.relativePath) };
}

export async function packagePrefix(db: RequestDb, packageId: string): Promise<string | null> {
  if (!uuidPattern.test(packageId)) return null;
  const rows = await db.$queryRaw<Array<{ s3_prefix: string }>>`
    SELECT s3_prefix FROM course_package WHERE id = ${packageId.toLowerCase()}::uuid LIMIT 1
  `;
  return rows[0]?.s3_prefix ?? null;
}

function toPackageSummary(row: {
  id: string;
  scorm_version: string;
  s3_prefix: string;
  validated_at: Date | null;
  manifest: unknown;
}): CoursePackageSummary {
  const manifest = asManifest(row.manifest);
  return {
    id: row.id,
    scormVersion: row.scorm_version === "2004" ? "2004" : "1.2",
    s3Prefix: row.s3_prefix,
    validatedAt: row.validated_at ? row.validated_at.toISOString() : null,
    moduleCount: manifest.moduleCount,
    tracksScore: manifest.tracksScore,
    tracksCompletion: manifest.tracksCompletion,
    title: manifest.title,
  };
}

function asManifest(value: unknown): {
  title: string | null;
  moduleCount: number;
  tracksScore: boolean;
  tracksCompletion: boolean;
  entryHref: string | null;
} {
  if (!value || typeof value !== "object") {
    return { title: null, moduleCount: 0, tracksScore: false, tracksCompletion: false, entryHref: null };
  }
  const record = value as Record<string, unknown>;
  return {
    title: typeof record.title === "string" ? record.title : null,
    moduleCount: Number(record.moduleCount ?? 0),
    tracksScore: record.tracksScore === true,
    tracksCompletion: record.tracksCompletion === true,
    entryHref: typeof record.entryHref === "string" ? record.entryHref : null,
  };
}

function manifestEntry(value: unknown): string | null {
  return asManifest(value).entryHref;
}

function contentTypeFor(relativePath: string): string {
  const lower = relativePath.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html; charset=utf-8";
  if (lower.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (lower.endsWith(".css")) return "text/css; charset=utf-8";
  if (lower.endsWith(".xml")) return "application/xml; charset=utf-8";
  if (lower.endsWith(".json")) return "application/json; charset=utf-8";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".woff2")) return "font/woff2";
  return "application/octet-stream";
}

function assertManager(context: RequestContext) {
  if (!managerRoles.has(context.role)) throw new AccessDeniedError();
}
