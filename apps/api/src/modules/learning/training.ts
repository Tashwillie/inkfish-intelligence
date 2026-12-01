// T-054. FR-LMS-5 / FR-WF-2. Training matrix from certificates, attempts and external qualifications.
// Amber within 30 days of expiry, then red. Rule-pack status lands in T-062.

import type { RequestContext, RequestDb } from "../tenancy/public";
import {
  listQualifications,
  listQualificationTimescales,
  listStaff,
  type QualificationTimescale,
} from "../workforce/public";
import {
  assembleTrainingMatrix,
  type AssembledMatrix,
  type MatrixAssignment,
  type MatrixCourse,
  type MatrixFact,
  type MatrixStaff,
} from "./training-status";

export type TrainingMatrix = AssembledMatrix & {
  timescales: readonly QualificationTimescale[];
  staffOptions: readonly { id: string; name: string }[];
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listTrainingMatrix(
  db: RequestDb,
  context: RequestContext,
  filter: { homeId?: string | null } = {},
): Promise<TrainingMatrix> {
  const homeId = filter.homeId && uuidPattern.test(filter.homeId) ? filter.homeId : undefined;
  const staffList = await listStaff(
    db,
    context,
    homeId ? { status: "in_post", homeId } : { status: "in_post" },
  );
  const timescales = await listQualificationTimescales(db, context);
  const people: MatrixStaff[] = staffList.people
    .filter((person) => person.status === "in_post")
    .map((person) => ({
      id: person.id,
      userId: person.userId,
      name: person.name,
      role: person.role,
      roleLabel: person.roleLabel,
      homeIds: person.homeIds,
    }));
  const qualifications = await listQualifications(
    db,
    context,
    people.map((person) => person.id),
  );
  const names = new Map(people.map((person) => [person.id, person.name]));
  const [courses, facts, assignments] = await Promise.all([
    loadCourses(db),
    loadFacts(
      db,
      people.map((person) => person.userId),
    ),
    loadAssignments(db),
  ]);
  const assembled = assembleTrainingMatrix({
    now: londonMidday(),
    staff: people,
    courses,
    facts,
    assignments,
    qualifications: qualifications.map((item) => ({
      ...item,
      staffName: names.get(item.staffId) ?? "Staff member",
    })),
  });
  return {
    ...assembled,
    timescales,
    staffOptions: people.map((person) => ({ id: person.id, name: person.name })),
  };
}

async function loadCourses(db: RequestDb): Promise<MatrixCourse[]> {
  const rows = await db.$queryRaw<
    Array<{ id: string; title: string; category: string; mandatory_for_roles: string[] | null }>
  >`
    SELECT id::text, title, category, mandatory_for_roles
    FROM course
    WHERE status = 'active'
    ORDER BY title, id
  `;
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    mandatoryForRoles: row.mandatory_for_roles ?? [],
  }));
}

async function loadFacts(db: RequestDb, userIds: readonly string[]): Promise<MatrixFact[]> {
  if (userIds.length === 0) return [];
  const rows = await db.$queryRaw<
    Array<{
      user_id: string;
      course_id: string;
      completion_status: string;
      success_status: string;
      score: string | null;
      certificate_id: string | null;
      expires_at: Date | null;
    }>
  >`
    SELECT DISTINCT ON (a.user_id, ca.course_id)
      a.user_id::text,
      ca.course_id::text,
      a.completion_status,
      a.success_status,
      a.score::text,
      cert.id::text AS certificate_id,
      cert.expires_at
    FROM course_attempt AS a
    JOIN course_assignment AS ca ON ca.id = a.assignment_id
    LEFT JOIN certificate AS cert ON cert.attempt_id = a.id
    WHERE a.user_id = ANY(${userIds}::uuid[])
    ORDER BY
      a.user_id,
      ca.course_id,
      (cert.id IS NOT NULL) DESC,
      cert.expires_at DESC NULLS FIRST,
      a.started_at DESC
  `;
  return rows.map((row) => ({
    userId: row.user_id,
    courseId: row.course_id,
    completionStatus: row.completion_status,
    successStatus: row.success_status,
    score: row.score !== null ? Number(row.score) : null,
    hasCertificate: Boolean(row.certificate_id),
    certificateExpiresAt: row.expires_at ? row.expires_at.toISOString() : null,
  }));
}

async function loadAssignments(db: RequestDb): Promise<MatrixAssignment[]> {
  const rows = await db.$queryRaw<
    Array<{
      course_id: string;
      assignee_type: string;
      assignee_user_id: string | null;
      assignee_role: string | null;
      assignee_home_id: string | null;
      due_at: Date | null;
    }>
  >`
    SELECT
      course_id::text,
      assignee_type,
      assignee_user_id::text,
      assignee_role,
      assignee_home_id::text,
      due_at
    FROM course_assignment
  `;
  return rows.map((row) => ({
    courseId: row.course_id,
    assigneeType: row.assignee_type,
    assigneeUserId: row.assignee_user_id,
    assigneeRole: row.assignee_role,
    assigneeHomeId: row.assignee_home_id,
    dueAt: row.due_at ? row.due_at.toISOString() : null,
  }));
}

function londonMidday(): Date {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) throw new Error("The London date could not be read.");
  return new Date(`${year}-${month}-${day}T12:00:00.000Z`);
}
