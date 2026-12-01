import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { DataTable } from "../../../components/data-table";
import { EmptyState } from "../../../components/empty-state";
import { KeyFigures } from "../../../components/key-figures";
import { PageHeader } from "../../../components/page-header";
import { StatusChip, type StatusTone } from "../../../components/status-chip";

export type CoursePackageSummary = {
  id: string;
  scormVersion: string;
  validatedAt: string | null;
  moduleCount: number;
  tracksScore: boolean;
  tracksCompletion: boolean;
  title: string | null;
};

export type CourseRow = {
  id: string;
  title: string;
  category: string;
  mandatoryForRoles: readonly string[];
  refresherMonths: number | null;
  provider: string | null;
  status: string;
  createdAt: string;
  packages: readonly CoursePackageSummary[];
};

export type UploadReport = {
  courseId: string;
  package: CoursePackageSummary;
  validation: {
    title: string | null;
    scormVersion: string;
    moduleCount: number;
    tracksScore: boolean;
    tracksCompletion: boolean;
  };
} | null;

export type AssignmentRow = {
  id: string;
  courseId: string;
  courseTitle: string;
  assigneeType: "user" | "role" | "home";
  assigneeUserId: string | null;
  assigneeUserName: string | null;
  assigneeRole: string | null;
  assigneeHomeId: string | null;
  assigneeHomeName: string | null;
  dueAt: string | null;
  reason: string | null;
  createdAt: string;
};

const categoryLabels: Record<string, string> = {
  safeguarding: "Safeguarding",
  physical_intervention: "Physical intervention",
  medication: "Medication",
  first_aid: "First aid",
  fire_safety: "Fire safety",
  data_protection: "Data protection",
  induction: "Induction",
  other: "Other",
};

export function CoursesScreen({
  summary,
  courses,
  figures,
  assignments,
  assignmentFigures,
  staffOptions,
  homeOptions,
  flash,
  error,
  uploadReport,
  createCourseAction,
  uploadPackageAction,
  createLaunchUrlAction,
  createAssignmentAction,
  runRemindersAction,
}: {
  summary: string;
  courses: readonly CourseRow[];
  figures: { total: number; live: number; draft: number; withPackage: number };
  assignments: readonly AssignmentRow[];
  assignmentFigures: {
    total: number;
    withDue: number;
    overdue: number;
    role: number;
    home: number;
    person: number;
  };
  staffOptions: readonly { userId: string; name: string }[];
  homeOptions: readonly { id: string; name: string }[];
  flash: string | null;
  error: string | null;
  uploadReport: UploadReport;
  createCourseAction: (formData: FormData) => Promise<void>;
  uploadPackageAction: (formData: FormData) => Promise<void>;
  createLaunchUrlAction: (formData: FormData) => Promise<void>;
  createAssignmentAction: (formData: FormData) => Promise<void>;
  runRemindersAction: () => Promise<void>;
}) {
  const liveCourses = courses.filter((course) => course.status === "active");

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Learning" title="Courses & SCORM" description={summary} />

      {flash ? (
        <p className="m-0 rounded-flat border border-status-green-fg/20 bg-status-green-bg px-4 py-3 text-[length:var(--text-small)] font-semibold text-status-green-fg">
          {flash}
        </p>
      ) : null}
      {error ? (
        <p className="m-0 rounded-flat border border-status-red-fg/20 bg-status-red-bg px-4 py-3 text-[length:var(--text-small)] font-semibold text-status-red-fg">
          {error}
        </p>
      ) : null}

      <KeyFigures
        figures={[
          { label: "Courses", value: String(figures.total), note: `${figures.live} live` },
          {
            label: "Assignments",
            value: String(assignmentFigures.total),
            note: `${assignmentFigures.person} people · ${assignmentFigures.role} roles · ${assignmentFigures.home} homes`,
          },
          {
            label: "Overdue",
            value: String(assignmentFigures.overdue),
            note: `${assignmentFigures.withDue} with a due date`,
            tone: assignmentFigures.overdue ? "amber" : "neutral",
          },
          { label: "Formats", value: "1.2 · 2004", note: "SCORM zip upload" },
        ]}
      />

      <div className="grid gap-[18px] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card
          title="Catalogue"
          flush
          actions={
            <span className="text-[length:var(--text-small)] text-ink-slate">
              {courses.length} course{courses.length === 1 ? "" : "s"}
            </span>
          }
        >
          {courses.length === 0 ? (
            <div className="px-[18px] py-4">
              <EmptyState icon={null} title="No courses yet">
                Add a course, then upload a SCORM 1.2 or 2004 zip.
              </EmptyState>
            </div>
          ) : (
            <DataTable
              label="Course catalogue"
              rowKey={(course) => course.id}
              rows={courses}
              columns={[
                {
                  header: "Course",
                  cell: (course) => (
                    <div>
                      <p className="m-0 font-bold">{course.title}</p>
                      <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
                        {categoryLabels[course.category] ?? course.category}
                        {course.provider ? ` · ${course.provider}` : ""}
                      </p>
                    </div>
                  ),
                },
                {
                  header: "Format",
                  cell: (course) =>
                    course.packages[0] ? `SCORM ${course.packages[0].scormVersion}` : "No package",
                },
                {
                  header: "Required for",
                  cell: (course) =>
                    course.mandatoryForRoles.length > 0
                      ? course.mandatoryForRoles.join(", ")
                      : "Not set",
                },
                {
                  header: "Renewal",
                  cell: (course) =>
                    course.refresherMonths ? `${course.refresherMonths} months` : "Once",
                },
                {
                  header: "Status",
                  cell: (course) => (
                    <StatusChip tone={statusTone(course.status)}>{statusLabel(course.status)}</StatusChip>
                  ),
                },
                {
                  header: "Actions",
                  cell: (course) => {
                    const latest = course.packages[0];
                    if (!latest) {
                      return (
                        <span className="text-[length:var(--text-small)] text-ink-slate">Upload first</span>
                      );
                    }
                    return (
                      <form action={createLaunchUrlAction}>
                        <input type="hidden" name="packageId" value={latest.id} />
                        <Button type="submit" size="small">
                          Launch test
                        </Button>
                      </form>
                    );
                  },
                },
              ]}
            />
          )}
        </Card>

        <div className="flex flex-col gap-[18px]">
          <Card title="New course">
            <form action={createCourseAction} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Title
                <input
                  name="title"
                  required
                  maxLength={200}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Category
                <select
                  name="category"
                  required
                  defaultValue="safeguarding"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  {Object.entries(categoryLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Mandatory for roles (comma-separated)
                <input
                  name="mandatoryForRoles"
                  placeholder="residential_support_worker, shift_lead"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Refresher months (optional)
                <input
                  name="refresherMonths"
                  type="number"
                  min={1}
                  max={120}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Provider (optional)
                <input
                  name="provider"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Status
                <select
                  name="status"
                  defaultValue="active"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  <option value="active">Live</option>
                  <option value="draft">Draft</option>
                </select>
              </label>
              <Button type="submit" variant="primary">
                Add course
              </Button>
            </form>
          </Card>

          <Card title="Upload a SCORM package">
            <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
              Drop a .zip with imsmanifest.xml. SCORM 1.2 or 2004 · up to 80 MB. The package is checked
              before it is stored.
            </p>
            <form action={uploadPackageAction} className="mt-3 flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Course
                <select
                  name="courseId"
                  required
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  disabled={courses.length === 0}
                >
                  {courses.length === 0 ? (
                    <option value="">Add a course first</option>
                  ) : (
                    courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                SCORM zip
                <input
                  name="file"
                  type="file"
                  accept=".zip,application/zip"
                  required
                  className="font-normal"
                />
              </label>
              <Button type="submit" variant="primary" disabled={courses.length === 0}>
                Validate and store
              </Button>
            </form>
            {uploadReport ? (
              <div className="mt-3 flex flex-col gap-2">
                <StatusChip tone="green">
                  Manifest valid · SCORM {uploadReport.validation.scormVersion} ·{" "}
                  {uploadReport.validation.moduleCount} module
                  {uploadReport.validation.moduleCount === 1 ? "" : "s"}
                </StatusChip>
                <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
                  {uploadReport.validation.title ?? "Untitled package"}
                  {uploadReport.validation.tracksScore ? " · tracks score" : ""}
                  {uploadReport.validation.tracksCompletion ? " · tracks completion" : ""}
                </p>
              </div>
            ) : null}
          </Card>

          <Card title="Assign a course">
            <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
              Assign by person, role or home. Leave due date blank to use the course refresher interval.
              People get an in-app task; email is queued until the mail provider is live.
            </p>
            <form action={createAssignmentAction} className="mt-3 flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Course
                <select
                  name="courseId"
                  required
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  disabled={liveCourses.length === 0}
                >
                  {liveCourses.length === 0 ? (
                    <option value="">Add a live course first</option>
                  ) : (
                    liveCourses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                        {course.refresherMonths ? ` · renews ${course.refresherMonths}m` : ""}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Assign to
                <select
                  name="assigneeType"
                  required
                  defaultValue="role"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  <option value="role">Role</option>
                  <option value="home">Home</option>
                  <option value="user">Person</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Role
                <select
                  name="assigneeRole"
                  defaultValue="residential_support_worker"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                >
                  <option value="residential_support_worker">Residential support worker</option>
                  <option value="shift_lead">Shift lead</option>
                  <option value="registered_manager">Registered manager</option>
                  <option value="responsible_individual">Responsible individual</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Home
                <select
                  name="assigneeHomeId"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  disabled={homeOptions.length === 0}
                >
                  {homeOptions.length === 0 ? (
                    <option value="">No homes in scope</option>
                  ) : (
                    homeOptions.map((home) => (
                      <option key={home.id} value={home.id}>
                        {home.name}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Person
                <select
                  name="assigneeUserId"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                  disabled={staffOptions.length === 0}
                >
                  {staffOptions.length === 0 ? (
                    <option value="">No staff in scope</option>
                  ) : (
                    staffOptions.map((person) => (
                      <option key={person.userId} value={person.userId}>
                        {person.name}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Due date (optional)
                <input
                  name="dueAt"
                  type="date"
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
                Reason (optional)
                <input
                  name="reason"
                  maxLength={2000}
                  className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-normal"
                />
              </label>
              <Button type="submit" variant="primary" disabled={liveCourses.length === 0}>
                Assign course
              </Button>
            </form>
            <form action={runRemindersAction} className="mt-3">
              <Button type="submit" size="small">
                Run due reminders now
              </Button>
            </form>
          </Card>
        </div>
      </div>

      <Card title="Assignments" flush>
        {assignments.length === 0 ? (
          <div className="px-[18px] py-4">
            <EmptyState icon={null} title="No assignments yet">
              Assign a course to a role, home or person. Due dates drive in-app and queued email reminders.
            </EmptyState>
          </div>
        ) : (
          <DataTable
            label="Course assignments"
            rowKey={(row) => row.id}
            rows={assignments}
            columns={[
              {
                header: "Course",
                cell: (row) => <span className="font-bold">{row.courseTitle}</span>,
              },
              {
                header: "Assigned to",
                cell: (row) => assigneeLabel(row),
              },
              {
                header: "Due",
                cell: (row) =>
                  row.dueAt
                    ? new Intl.DateTimeFormat("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      }).format(new Date(row.dueAt))
                    : "—",
              },
              {
                header: "Reason",
                cell: (row) => row.reason ?? "—",
              },
            ]}
          />
        )}
      </Card>
    </main>
  );
}

function assigneeLabel(row: AssignmentRow): string {
  if (row.assigneeType === "user") return row.assigneeUserName ?? "Person";
  if (row.assigneeType === "home") return row.assigneeHomeName ?? "Home";
  return row.assigneeRole?.replaceAll("_", " ") ?? "Role";
}

function statusTone(status: string): StatusTone {
  if (status === "active") return "green";
  if (status === "draft") return "amber";
  return "neutral";
}

function statusLabel(status: string): string {
  if (status === "active") return "Live";
  if (status === "draft") return "Draft";
  if (status === "retired") return "Retired";
  return status;
}
