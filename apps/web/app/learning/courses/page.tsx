import { cookies } from "next/headers";
import { roleLabels } from "@inkfish/shared";
import { AppShell } from "../../../components/app-shell";
import { AccessDenied } from "../../../components/work-surface";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import {
  createAssignmentAction,
  createCourseAction,
  createLaunchUrlAction,
  runRemindersAction,
  uploadPackageAction,
} from "./actions";
import {
  CoursesScreen,
  type AssignmentRow,
  type CourseRow,
  type UploadReport,
} from "./courses-screen";

export const metadata = { title: "Courses & SCORM · Inkfish Intelligence" };

type CatalogueResponse = {
  courses: CourseRow[];
  figures: {
    total: number;
    live: number;
    draft: number;
    withPackage: number;
  };
};

type AssignmentsResponse = {
  assignments: AssignmentRow[];
  figures: {
    total: number;
    withDue: number;
    overdue: number;
    role: number;
    home: number;
    person: number;
  };
};

type StaffOption = { userId: string; name: string };
type HomeOption = { id: string; name: string };

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ flash?: string; error?: string; report?: string }>;
}) {
  const gate = await guardPage("courses");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const query = await searchParams;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  const [catalogue, assignments, staff, homes] = await Promise.all([
    loadCatalogue(sealed),
    loadAssignments(sealed),
    loadStaff(sealed),
    loadHomes(sealed),
  ]);

  return (
    <AppShell
      crumbs={["People", "Courses & SCORM"]}
      context="People"
      activeLabel="Learning"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope: "Learning",
      }}
    >
      <CoursesScreen
        summary={gate.copy.summary}
        courses={catalogue.ok ? catalogue.data.courses : []}
        figures={
          catalogue.ok
            ? catalogue.data.figures
            : { total: 0, live: 0, draft: 0, withPackage: 0 }
        }
        assignments={assignments.ok ? assignments.data.assignments : []}
        assignmentFigures={
          assignments.ok
            ? assignments.data.figures
            : { total: 0, withDue: 0, overdue: 0, role: 0, home: 0, person: 0 }
        }
        staffOptions={staff}
        homeOptions={homes}
        flash={flashMessage(query.flash)}
        error={
          query.error
            ? decodeURIComponent(query.error)
            : catalogue.ok
              ? null
              : catalogue.error
        }
        uploadReport={parseReport(query.report)}
        createCourseAction={createCourseAction}
        uploadPackageAction={uploadPackageAction}
        createLaunchUrlAction={createLaunchUrlAction}
        createAssignmentAction={createAssignmentAction}
        runRemindersAction={runRemindersAction}
      />
    </AppShell>
  );
}

async function loadCatalogue(
  sealed: string | undefined,
): Promise<{ ok: true; data: CatalogueResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The course catalogue could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/courses`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "The course catalogue could not be loaded." };
    return { ok: true, data: (await response.json()) as CatalogueResponse };
  } catch {
    return { ok: false, error: "The course catalogue could not be loaded." };
  }
}

function parseReport(value: string | undefined): UploadReport {
  if (!value) return null;
  try {
    const json = Buffer.from(value, "base64url").toString("utf8");
    return JSON.parse(json) as UploadReport;
  } catch {
    return null;
  }
}

async function loadAssignments(
  sealed: string | undefined,
): Promise<{ ok: true; data: AssignmentsResponse } | { ok: false }> {
  if (!sealed) return { ok: false };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/learning/assignments`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false };
    return { ok: true, data: (await response.json()) as AssignmentsResponse };
  } catch {
    return { ok: false };
  }
}

async function loadStaff(sealed: string | undefined): Promise<StaffOption[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/staff`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as { people?: Array<{ userId: string; name: string; status: string }> };
    return (payload.people ?? [])
      .filter((person) => person.status === "in_post")
      .map((person) => ({ userId: person.userId, name: person.name }));
  } catch {
    return [];
  }
}

async function loadHomes(sealed: string | undefined): Promise<HomeOption[]> {
  if (!sealed) return [];
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/homes`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as { homes?: HomeOption[] };
    return payload.homes ?? [];
  } catch {
    return [];
  }
}

function flashMessage(value: string | undefined): string | null {
  if (value === "created") return "Course added to the catalogue.";
  if (value === "uploaded") return "SCORM package checked and stored.";
  if (value === "assigned") return "Course assigned. Reminders queued for people in scope.";
  if (value === "reminders") return "Due and overdue reminders have been queued.";
  return null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
