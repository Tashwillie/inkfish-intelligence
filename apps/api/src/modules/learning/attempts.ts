// T-052. FR-LMS-2. Learner attempts: start/resume, CMI commit, bookmark, signed launch.

import { randomUUID } from "node:crypto";
import { AccessDeniedError } from "../tenancy/public";
import type { RequestContext, RequestDb } from "../tenancy/public";
import { findMatchingAssignmentId } from "./assignments";
import { createLaunchUrl, type LaunchUrl } from "./courses";
import type { ScormVersion } from "./public";

export type MyLearningItem = {
  courseId: string;
  title: string;
  category: string;
  packageId: string | null;
  scormVersion: ScormVersion | null;
  attemptId: string | null;
  assignmentId: string | null;
  dueAt: string | null;
  completionStatus: string | null;
  successStatus: string | null;
  score: number | null;
  bookmark: string | null;
  progressPercent: number | null;
  canPlay: boolean;
};

export type MyLearningBoard = {
  items: readonly MyLearningItem[];
  figures: {
    inProgress: number;
    completed: number;
    available: number;
  };
};

export type AttemptDetail = {
  id: string;
  courseId: string;
  courseTitle: string;
  packageId: string;
  scormVersion: ScormVersion;
  entryHref: string | null;
  completionStatus: string;
  successStatus: string;
  score: number | null;
  bookmark: string | null;
  cmiData: Record<string, unknown>;
  startedAt: string;
  completedAt: string | null;
  certificateId: string | null;
  certificateExpiresAt: string | null;
  certificateIssued: boolean;
  launch: LaunchUrl;
};

export type CmiCommitInput = {
  cmiData?: Record<string, unknown>;
  completionStatus?: string;
  successStatus?: string;
  score?: number | null;
  bookmark?: string | null;
  totalTime?: string | null;
};

export class AttemptValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AttemptValidationError";
  }
}

const learnerRoles = new Set([
  "residential_support_worker",
  "shift_lead",
  "registered_manager",
  "responsible_individual",
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const completionValues = new Set(["unknown", "completed", "incomplete", "not_attempted"]);
const successValues = new Set(["unknown", "passed", "failed"]);

export async function listMyLearning(
  db: RequestDb,
  context: RequestContext,
): Promise<MyLearningBoard> {
  assertLearner(context);
  const courses = await db.$queryRaw<
    Array<{
      id: string;
      title: string;
      category: string;
      mandatory_for_roles: string[] | null;
      package_id: string | null;
      scorm_version: string | null;
    }>
  >`
    SELECT
      c.id::text,
      c.title,
      c.category,
      c.mandatory_for_roles,
      p.id::text AS package_id,
      p.scorm_version
    FROM course AS c
    LEFT JOIN LATERAL (
      SELECT id, scorm_version
      FROM course_package
      WHERE course_id = c.id
      ORDER BY validated_at DESC NULLS LAST, created_at DESC
      LIMIT 1
    ) AS p ON true
    WHERE c.status = 'active'
    ORDER BY c.title, c.id
  `;

  const attempts = await db.$queryRaw<
    Array<{
      id: string;
      course_id: string;
      package_id: string;
      completion_status: string;
      success_status: string;
      score: string | null;
      bookmark: string | null;
      cmi_data: unknown;
      started_at: Date;
    }>
  >`
    SELECT
      a.id::text,
      ca.course_id::text,
      a.package_id::text,
      a.completion_status,
      a.success_status,
      a.score::text,
      a.bookmark,
      a.cmi_data,
      a.started_at
    FROM course_attempt AS a
    JOIN course_assignment AS ca ON ca.id = a.assignment_id
    WHERE a.user_id = ${context.userId}::uuid
    ORDER BY a.started_at DESC, a.id
  `;

  const assignments = await db.$queryRaw<
    Array<{ id: string; course_id: string; due_at: Date | null }>
  >`
    SELECT a.id::text, a.course_id::text, a.due_at
    FROM course_assignment AS a
    WHERE
      (a.assignee_type = 'user' AND a.assignee_user_id = ${context.userId}::uuid)
      OR (a.assignee_type = 'role' AND a.assignee_role = ${context.role})
      OR (
        a.assignee_type = 'home'
        AND a.assignee_home_id = ANY(${context.homeIds}::uuid[])
      )
    ORDER BY
      CASE a.assignee_type WHEN 'user' THEN 0 WHEN 'home' THEN 1 ELSE 2 END,
      a.due_at NULLS LAST,
      a.created_at DESC
  `;

  const latestByCourse = new Map<string, (typeof attempts)[number]>();
  for (const attempt of attempts) {
    if (!latestByCourse.has(attempt.course_id)) latestByCourse.set(attempt.course_id, attempt);
  }
  const assignmentByCourse = new Map<string, (typeof assignments)[number]>();
  for (const assignment of assignments) {
    if (!assignmentByCourse.has(assignment.course_id)) {
      assignmentByCourse.set(assignment.course_id, assignment);
    }
  }

  const items: MyLearningItem[] = [];
  for (const course of courses) {
    const attempt = latestByCourse.get(course.id);
    const assignment = assignmentByCourse.get(course.id);
    const mandatory = course.mandatory_for_roles ?? [];
    const relevant =
      Boolean(attempt) ||
      Boolean(assignment) ||
      mandatory.includes(context.role) ||
      mandatory.length === 0;
    if (!relevant) continue;
    items.push({
      courseId: course.id,
      title: course.title,
      category: course.category,
      packageId: course.package_id,
      scormVersion:
        course.scorm_version === "2004" ? "2004" : course.scorm_version === "1.2" ? "1.2" : null,
      attemptId: attempt?.id ?? null,
      assignmentId: assignment?.id ?? null,
      dueAt: assignment?.due_at ? assignment.due_at.toISOString() : null,
      completionStatus: attempt?.completion_status ?? null,
      successStatus: attempt?.success_status ?? null,
      score: attempt?.score !== null && attempt?.score !== undefined ? Number(attempt.score) : null,
      bookmark: attempt?.bookmark ?? null,
      progressPercent: progressFromCmi(attempt?.cmi_data, attempt?.completion_status ?? null),
      canPlay: Boolean(course.package_id),
    });
  }

  return {
    items,
    figures: {
      inProgress: items.filter((item) => item.completionStatus === "incomplete").length,
      completed: items.filter((item) => item.completionStatus === "completed").length,
      available: items.filter((item) => item.canPlay && !item.attemptId).length,
    },
  };
}

export async function startOrResumeAttempt(
  db: RequestDb,
  context: RequestContext,
  courseId: string,
  apiPublicBase: string,
): Promise<AttemptDetail> {
  assertLearner(context);
  if (!uuidPattern.test(courseId)) throw new AccessDeniedError();

  const courseRows = await db.$queryRaw<
    Array<{
      id: string;
      title: string;
      package_id: string | null;
      scorm_version: string | null;
      manifest: unknown;
    }>
  >`
    SELECT
      c.id::text,
      c.title,
      p.id::text AS package_id,
      p.scorm_version,
      p.manifest
    FROM course AS c
    LEFT JOIN LATERAL (
      SELECT id, scorm_version, manifest
      FROM course_package
      WHERE course_id = c.id
      ORDER BY validated_at DESC NULLS LAST, created_at DESC
      LIMIT 1
    ) AS p ON true
    WHERE c.id = ${courseId.toLowerCase()}::uuid
      AND c.status = 'active'
    LIMIT 1
  `;
  const course = courseRows[0];
  if (!course?.package_id || !course.scorm_version) {
    throw new AttemptValidationError("This course has no playable SCORM package yet.");
  }

  const open = await db.$queryRaw<Array<{ id: string }>>`
    SELECT a.id::text
    FROM course_attempt AS a
    JOIN course_assignment AS ca ON ca.id = a.assignment_id
    WHERE a.user_id = ${context.userId}::uuid
      AND ca.course_id = ${courseId.toLowerCase()}::uuid
      AND a.completion_status IN ('incomplete', 'not_attempted', 'unknown')
    ORDER BY a.started_at DESC
    LIMIT 1
  `;
  if (open[0]) return getAttemptDetail(db, context, open[0].id, apiPublicBase);

  const matched = await findMatchingAssignmentId(db, context, courseId);
  const assignmentId = matched ?? (await ensureSelfAssignment(db, context, courseId));
  const attemptId = randomUUID();
  await db.$executeRaw`
    INSERT INTO course_attempt (
      id, tenant_id, assignment_id, package_id, user_id, cmi_data,
      completion_status, success_status, created_by
    ) VALUES (
      ${attemptId}::uuid,
      ${context.tenantId}::uuid,
      ${assignmentId}::uuid,
      ${course.package_id}::uuid,
      ${context.userId}::uuid,
      '{}'::jsonb,
      'incomplete',
      'unknown',
      ${context.userId}::uuid
    )
  `;
  return getAttemptDetail(db, context, attemptId, apiPublicBase);
}

export async function getAttemptDetail(
  db: RequestDb,
  context: RequestContext,
  attemptId: string,
  apiPublicBase: string,
  certificateIssued = false,
): Promise<AttemptDetail> {
  assertLearner(context);
  if (!uuidPattern.test(attemptId)) throw new AccessDeniedError();
  const rows = await db.$queryRaw<
    Array<{
      id: string;
      package_id: string;
      course_id: string;
      course_title: string;
      scorm_version: string;
      manifest: unknown;
      completion_status: string;
      success_status: string;
      score: string | null;
      bookmark: string | null;
      cmi_data: unknown;
      started_at: Date;
      completed_at: Date | null;
      user_id: string;
      certificate_id: string | null;
      certificate_expires_at: Date | null;
    }>
  >`
    SELECT
      a.id::text,
      a.package_id::text,
      ca.course_id::text,
      c.title AS course_title,
      p.scorm_version,
      p.manifest,
      a.completion_status,
      a.success_status,
      a.score::text,
      a.bookmark,
      a.cmi_data,
      a.started_at,
      a.completed_at,
      a.user_id::text,
      cert.id::text AS certificate_id,
      cert.expires_at AS certificate_expires_at
    FROM course_attempt AS a
    JOIN course_assignment AS ca ON ca.id = a.assignment_id
    JOIN course AS c ON c.id = ca.course_id
    JOIN course_package AS p ON p.id = a.package_id
    LEFT JOIN certificate AS cert ON cert.attempt_id = a.id
    WHERE a.id = ${attemptId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) throw new AccessDeniedError();
  if (row.user_id !== context.userId && !canManage(context)) throw new AccessDeniedError();

  const launch = await createLaunchUrl(db, context, row.package_id, apiPublicBase);
  const manifest =
    row.manifest && typeof row.manifest === "object"
      ? (row.manifest as Record<string, unknown>)
      : {};
  return {
    id: row.id,
    courseId: row.course_id,
    courseTitle: row.course_title,
    packageId: row.package_id,
    scormVersion: row.scorm_version === "2004" ? "2004" : "1.2",
    entryHref: typeof manifest.entryHref === "string" ? manifest.entryHref : null,
    completionStatus: row.completion_status,
    successStatus: row.success_status,
    score: row.score !== null ? Number(row.score) : null,
    bookmark: row.bookmark,
    cmiData: asObject(row.cmi_data),
    startedAt: row.started_at.toISOString(),
    completedAt: row.completed_at ? row.completed_at.toISOString() : null,
    certificateId: row.certificate_id,
    certificateExpiresAt: row.certificate_expires_at
      ? row.certificate_expires_at.toISOString()
      : null,
    certificateIssued,
    launch,
  };
}

export async function commitAttemptCmi(
  db: RequestDb,
  context: RequestContext,
  attemptId: string,
  input: CmiCommitInput,
  apiPublicBase: string,
): Promise<AttemptDetail> {
  assertLearner(context);
  if (!uuidPattern.test(attemptId)) throw new AccessDeniedError();

  const existing = await db.$queryRaw<Array<{ user_id: string; cmi_data: unknown }>>`
    SELECT user_id::text, cmi_data
    FROM course_attempt
    WHERE id = ${attemptId.toLowerCase()}::uuid
    LIMIT 1
  `;
  const row = existing[0];
  if (!row) throw new AccessDeniedError();
  if (row.user_id !== context.userId) throw new AccessDeniedError();

  const merged = {
    ...asObject(row.cmi_data),
    ...(input.cmiData ? asObject(input.cmiData) : {}),
  };
  const completion = deriveCompletion(input, merged);
  const success = deriveSuccess(input, merged);
  const score = deriveScore(input, merged);
  const bookmark = deriveBookmark(input, merged);
  const totalTime =
    typeof input.totalTime === "string"
      ? input.totalTime
      : typeof merged["cmi.core.session_time"] === "string"
        ? String(merged["cmi.core.session_time"])
        : typeof merged["cmi.session_time"] === "string"
          ? String(merged["cmi.session_time"])
          : null;
  const completedAt = completion === "completed" ? new Date().toISOString() : null;
  const cmiJson = JSON.stringify(merged);

  await db.$executeRaw`
    UPDATE course_attempt
    SET
      cmi_data = ${cmiJson}::jsonb,
      completion_status = ${completion},
      success_status = ${success},
      score = ${score},
      bookmark = ${bookmark},
      total_time = ${totalTime},
      completed_at = CASE
        WHEN ${completion} = 'completed' THEN COALESCE(completed_at, ${completedAt}::timestamptz)
        ELSE completed_at
      END,
      updated_at = now()
    WHERE id = ${attemptId.toLowerCase()}::uuid
  `;

  // T-054. FR-LMS-5. A pass writes one certificate. A failed attempt does not.
  const certificateIssued = await issueCertificateIfPassed(
    db,
    context,
    attemptId,
    completion,
    success,
  );
  return getAttemptDetail(db, context, attemptId, apiPublicBase, certificateIssued);
}

async function issueCertificateIfPassed(
  db: RequestDb,
  context: RequestContext,
  attemptId: string,
  completion: string,
  success: string,
): Promise<boolean> {
  if (completion !== "completed" || success === "failed") return false;
  const id = randomUUID();
  const fileKey = `certificates/${context.tenantId}/${id}`;
  const inserted = await db.$queryRaw<Array<{ id: string }>>`
    INSERT INTO certificate (
      id, tenant_id, attempt_id, issued_at, expires_at, file_key, created_by
    )
    SELECT
      ${id}::uuid,
      a.tenant_id,
      a.id,
      COALESCE(a.completed_at, now()),
      CASE
        WHEN c.refresher_months IS NULL THEN NULL
        ELSE COALESCE(a.completed_at, now()) + (c.refresher_months * interval '1 month')
      END,
      ${fileKey},
      ${context.userId}::uuid
    FROM course_attempt AS a
    JOIN course_assignment AS ca ON ca.id = a.assignment_id
    JOIN course AS c ON c.id = ca.course_id
    WHERE a.id = ${attemptId.toLowerCase()}::uuid
      AND a.completion_status = 'completed'
      AND a.success_status <> 'failed'
      AND NOT EXISTS (
        SELECT 1 FROM certificate AS existing WHERE existing.attempt_id = a.id
      )
    RETURNING id::text
  `;
  return inserted.length > 0;
}

async function ensureSelfAssignment(
  db: RequestDb,
  context: RequestContext,
  courseId: string,
): Promise<string> {
  const existing = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id::text
    FROM course_assignment
    WHERE course_id = ${courseId.toLowerCase()}::uuid
      AND assignee_type = 'user'
      AND assignee_user_id = ${context.userId}::uuid
    LIMIT 1
  `;
  if (existing[0]) return existing[0].id;
  const id = randomUUID();
  await db.$executeRaw`
    INSERT INTO course_assignment (
      id, tenant_id, course_id, assignee_type, assignee_user_id, assigned_by, reason, created_by
    ) VALUES (
      ${id}::uuid,
      ${context.tenantId}::uuid,
      ${courseId.toLowerCase()}::uuid,
      'user',
      ${context.userId}::uuid,
      ${context.userId}::uuid,
      'Self-enrol for SCORM attempt',
      ${context.userId}::uuid
    )
  `;
  return id;
}

function progressFromCmi(cmi: unknown, completion: string | null): number | null {
  if (completion === "completed") return 100;
  const data = asObject(cmi);
  const progress =
    numberish(data["cmi.progress_measure"]) ??
    numberish(data["cmi.core.score.raw"]) ??
    numberish(data["cmi.score.raw"]);
  if (progress === null) return completion === "incomplete" ? 0 : null;
  return Math.max(
    0,
    Math.min(100, progress <= 1 ? Math.round(progress * 100) : Math.round(progress)),
  );
}

function deriveCompletion(input: CmiCommitInput, cmi: Record<string, unknown>): string {
  if (input.completionStatus && completionValues.has(input.completionStatus)) {
    return input.completionStatus;
  }
  const lesson =
    stringish(cmi["cmi.core.lesson_status"]) ??
    stringish(cmi["cmi.completion_status"]) ??
    stringish(cmi["cmi.success_status"]);
  if (!lesson) return "incomplete";
  if (["completed", "passed"].includes(lesson)) return "completed";
  if (["incomplete", "browsed", "failed", "unknown"].includes(lesson)) return "incomplete";
  if (lesson === "not attempted" || lesson === "not_attempted") return "not_attempted";
  return "incomplete";
}

function deriveSuccess(input: CmiCommitInput, cmi: Record<string, unknown>): string {
  if (input.successStatus && successValues.has(input.successStatus)) return input.successStatus;
  const value = stringish(cmi["cmi.success_status"]) ?? stringish(cmi["cmi.core.lesson_status"]);
  if (value === "passed") return "passed";
  if (value === "failed") return "failed";
  return "unknown";
}

function deriveScore(input: CmiCommitInput, cmi: Record<string, unknown>): number | null {
  if (input.score !== undefined) return input.score;
  return (
    numberish(cmi["cmi.core.score.raw"]) ??
    numberish(cmi["cmi.score.raw"]) ??
    numberish(cmi["cmi.score.scaled"])
  );
}

function deriveBookmark(input: CmiCommitInput, cmi: Record<string, unknown>): string | null {
  if (input.bookmark !== undefined) return input.bookmark;
  return (
    stringish(cmi["cmi.core.lesson_location"]) ??
    stringish(cmi["cmi.location"]) ??
    stringish(cmi["cmi.suspend_data"])
  );
}

function asObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function stringish(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function numberish(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && !Number.isNaN(Number(value)))
    return Number(value);
  return null;
}

function assertLearner(context: RequestContext) {
  if (!learnerRoles.has(context.role)) throw new AccessDeniedError();
}

function canManage(context: RequestContext) {
  return (
    context.role === "registered_manager" ||
    context.role === "responsible_individual" ||
    context.role === "tenant_admin"
  );
}
