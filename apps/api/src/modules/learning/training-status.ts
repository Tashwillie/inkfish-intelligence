// T-054. FR-LMS-5. Expiry on the training matrix: in date, amber within 30 days, then red.
// The nightly compliance runner (T-062) will consume the same statuses. This module does not write rule results.

export const TRAINING_EXPIRY_WINDOW_DAYS = 30;

export type TrainingTone = "green" | "amber" | "red" | "neutral";

export type TrainingCellStatus =
  "in_date" | "expiring" | "overdue" | "in_progress" | "outstanding" | "not_required";

export type TrainingCell = {
  status: TrainingCellStatus;
  label: string;
  tone: TrainingTone;
};

export type MatrixStaff = {
  id: string;
  userId: string;
  name: string;
  role: string;
  roleLabel: string;
  homeIds: readonly string[];
};

export type MatrixCourse = {
  id: string;
  title: string;
  category: string;
  mandatoryForRoles: readonly string[];
};

export type MatrixFact = {
  userId: string;
  courseId: string;
  completionStatus: string;
  successStatus: string;
  score: number | null;
  hasCertificate: boolean;
  certificateExpiresAt: string | null;
};

export type MatrixAssignment = {
  courseId: string;
  assigneeType: string;
  assigneeUserId: string | null;
  assigneeRole: string | null;
  assigneeHomeId: string | null;
  dueAt: string | null;
};

export type MatrixQualification = {
  id: string;
  staffId: string;
  staffName: string;
  type: string;
  status: string;
  dueBy: string | null;
  achievedAt: string | null;
  hasEvidence: boolean;
};

export type AssembledMatrix = {
  figures: {
    inDatePercent: number;
    expiringWithin30: number;
    overdue: number;
    coursesAssigned: number;
  };
  columns: { courseId: string; title: string; category: string }[];
  rows: {
    staffId: string;
    name: string;
    roleLabel: string;
    cells: ({ courseId: string } & TrainingCell)[];
  }[];
  byCourse: {
    courseId: string;
    title: string;
    requiredFor: string;
    inDatePercent: number;
  }[];
  expiring: { staffName: string; item: string; label: string; dueOn: string | null }[];
  qualifications: ({ label: string; tone: TrainingTone } & MatrixQualification)[];
};

const dayMs = 86_400_000;

export function classifyTrainingCell(input: {
  required: boolean;
  now: Date;
  hasCertificate: boolean;
  certificateExpiresAt: Date | null;
  completionStatus: string | null;
  successStatus: string | null;
  score: number | null;
  dueAt: Date | null;
}): TrainingCell {
  if (input.hasCertificate) {
    return certificateCell(input.now, input.certificateExpiresAt);
  }
  if (input.completionStatus === "completed" && input.successStatus !== "failed") {
    return { status: "in_date", label: "In date", tone: "green" };
  }
  if (input.completionStatus === "completed" && input.successStatus === "failed") {
    return { status: "overdue", label: "Not passed", tone: "red" };
  }
  if (input.completionStatus === "incomplete" || input.completionStatus === "not_attempted") {
    const scoreLabel =
      input.score !== null && Number.isFinite(input.score)
        ? `${Math.round(input.score)}%`
        : "In progress";
    return { status: "in_progress", label: scoreLabel, tone: "amber" };
  }
  if (!input.required) {
    return { status: "not_required", label: "Not required", tone: "neutral" };
  }
  if (input.dueAt) {
    const days = daysUntil(input.now, input.dueAt);
    if (days < 0) return { status: "overdue", label: "Overdue", tone: "red" };
    if (days <= TRAINING_EXPIRY_WINDOW_DAYS) {
      return { status: "expiring", label: daysLabel(days), tone: "amber" };
    }
  }
  return { status: "outstanding", label: "Required", tone: "amber" };
}

export function classifyQualification(input: {
  status: string;
  dueBy: string | null;
  today: string;
}): TrainingCell {
  if (input.status === "achieved") return { status: "in_date", label: "Achieved", tone: "green" };
  if (input.status === "exempt")
    return { status: "not_required", label: "Exempt", tone: "neutral" };
  if (input.dueBy && input.dueBy < input.today) {
    return { status: "overdue", label: "Overdue", tone: "red" };
  }
  if (input.dueBy) {
    const days = daysBetweenDates(input.today, input.dueBy);
    if (days <= TRAINING_EXPIRY_WINDOW_DAYS) {
      return { status: "expiring", label: daysLabel(days), tone: "amber" };
    }
  }
  if (input.status === "in_progress")
    return { status: "in_progress", label: "In progress", tone: "amber" };
  return { status: "outstanding", label: "Required", tone: "amber" };
}

export function assembleTrainingMatrix(input: {
  now: Date;
  staff: readonly MatrixStaff[];
  courses: readonly MatrixCourse[];
  facts: readonly MatrixFact[];
  assignments: readonly MatrixAssignment[];
  qualifications: readonly MatrixQualification[];
}): AssembledMatrix {
  const today = utcDate(input.now);
  const factKey = new Map<string, MatrixFact>();
  for (const fact of input.facts) factKey.set(`${fact.userId}:${fact.courseId}`, fact);

  const rows = input.staff.map((person) => {
    const cells = input.courses.map((course) => {
      const fact = factKey.get(`${person.userId}:${course.id}`) ?? null;
      const dueAt = earliestDue(input.assignments, person, course.id);
      const required =
        course.mandatoryForRoles.includes(person.role) ||
        input.assignments.some(
          (item) => item.courseId === course.id && assignmentMatches(item, person),
        );
      const cell = classifyTrainingCell({
        required,
        now: input.now,
        hasCertificate: fact?.hasCertificate ?? false,
        certificateExpiresAt: fact?.certificateExpiresAt
          ? new Date(fact.certificateExpiresAt)
          : null,
        completionStatus: fact?.completionStatus ?? null,
        successStatus: fact?.successStatus ?? null,
        score: fact?.score ?? null,
        dueAt,
      });
      return { courseId: course.id, ...cell };
    });
    return { staffId: person.id, name: person.name, roleLabel: person.roleLabel, cells };
  });

  const usedCourseIds = new Set<string>();
  for (const row of rows) {
    for (const cell of row.cells) {
      if (cell.status !== "not_required") usedCourseIds.add(cell.courseId);
    }
  }
  const columns = input.courses
    .filter((course) => usedCourseIds.has(course.id))
    .map((course) => ({ courseId: course.id, title: course.title, category: course.category }));
  const columnIds = new Set(columns.map((column) => column.courseId));
  const visibleRows = rows.map((row) => ({
    ...row,
    cells: row.cells.filter((cell) => columnIds.has(cell.courseId)),
  }));

  const requiredCells = visibleRows.flatMap((row) =>
    row.cells.filter((cell) => cell.status !== "not_required"),
  );
  const inDate = requiredCells.filter((cell) => cell.status === "in_date").length;
  const expiringCells = requiredCells.filter((cell) => cell.status === "expiring");
  const overdueCells = requiredCells.filter((cell) => cell.status === "overdue");

  const qualifications = input.qualifications.map((item) => {
    const cell = classifyQualification({ status: item.status, dueBy: item.dueBy, today });
    return { ...item, label: cell.label, tone: cell.tone, classified: cell.status };
  });
  const expiringQualifications = qualifications.filter((item) => item.classified === "expiring");
  const overdueQualifications = qualifications.filter((item) => item.classified === "overdue");

  const expiring = [
    ...visibleRows.flatMap((row) =>
      row.cells
        .filter((cell) => cell.status === "expiring")
        .map((cell) => ({
          staffName: row.name,
          item: columns.find((column) => column.courseId === cell.courseId)?.title ?? "Course",
          label: cell.label,
          dueOn: null as string | null,
        })),
    ),
    ...expiringQualifications.map((item) => ({
      staffName: item.staffName,
      item: qualificationTitle(item.type),
      label: item.label,
      dueOn: item.dueBy,
    })),
  ];

  const byCourse = columns.map((column) => {
    const cells = visibleRows
      .map((row) => row.cells.find((cell) => cell.courseId === column.courseId))
      .filter(Boolean);
    const required = cells.filter((cell) => cell && cell.status !== "not_required");
    const met = required.filter((cell) => cell && cell.status === "in_date").length;
    const course = input.courses.find((item) => item.id === column.courseId);
    return {
      courseId: column.courseId,
      title: column.title,
      requiredFor: requiredForLabel(course?.mandatoryForRoles ?? []),
      inDatePercent: required.length === 0 ? 0 : Math.round((met / required.length) * 100),
    };
  });

  const coursesAssigned = input.assignments.filter((item) =>
    input.staff.some((person) => assignmentMatches(item, person)),
  ).length;

  const overdueNoteCount = overdueCells.length + overdueQualifications.length;
  return {
    figures: {
      inDatePercent:
        requiredCells.length === 0 ? 0 : Math.round((inDate / requiredCells.length) * 100),
      expiringWithin30: expiringCells.length + expiringQualifications.length,
      overdue: overdueNoteCount,
      coursesAssigned,
    },
    columns,
    rows: visibleRows,
    byCourse,
    expiring,
    qualifications: qualifications.map((item) => ({
      id: item.id,
      staffId: item.staffId,
      staffName: item.staffName,
      type: item.type,
      status: item.status,
      dueBy: item.dueBy,
      achievedAt: item.achievedAt,
      hasEvidence: item.hasEvidence,
      label: item.label,
      tone: item.tone,
    })),
  };
}

function certificateCell(now: Date, expiresAt: Date | null): TrainingCell {
  if (!expiresAt) return { status: "in_date", label: "In date", tone: "green" };
  const days = daysUntil(now, expiresAt);
  if (days < 0) return { status: "overdue", label: "Expired", tone: "red" };
  if (days <= TRAINING_EXPIRY_WINDOW_DAYS) {
    return { status: "expiring", label: daysLabel(days), tone: "amber" };
  }
  return { status: "in_date", label: "In date", tone: "green" };
}

function earliestDue(
  assignments: readonly MatrixAssignment[],
  person: MatrixStaff,
  courseId: string,
): Date | null {
  const dates = assignments
    .filter((item) => item.courseId === courseId && item.dueAt && assignmentMatches(item, person))
    .map((item) => new Date(item.dueAt as string))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((left, right) => left.getTime() - right.getTime());
  return dates[0] ?? null;
}

function assignmentMatches(item: MatrixAssignment, person: MatrixStaff): boolean {
  if (item.assigneeType === "user") return item.assigneeUserId === person.userId;
  if (item.assigneeType === "role") return item.assigneeRole === person.role;
  if (item.assigneeType === "home") {
    return item.assigneeHomeId !== null && person.homeIds.includes(item.assigneeHomeId);
  }
  return false;
}

function requiredForLabel(roles: readonly string[]): string {
  if (roles.length === 0) return "Assigned people";
  return roles.map((role) => role.replaceAll("_", " ")).join(", ");
}

function qualificationTitle(type: string): string {
  if (type === "L3") return "Level 3 diploma";
  if (type === "L5") return "Level 5 diploma";
  return "Other qualification";
}

function daysUntil(now: Date, then: Date): number {
  return daysBetweenDates(utcDate(now), utcDate(then));
}

function daysBetweenDates(fromDay: string, toDay: string): number {
  const from = Date.parse(`${fromDay}T00:00:00.000Z`);
  const to = Date.parse(`${toDay}T00:00:00.000Z`);
  return Math.round((to - from) / dayMs);
}

function utcDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function daysLabel(days: number): string {
  if (days <= 0) return "Today";
  return `${days}d`;
}
