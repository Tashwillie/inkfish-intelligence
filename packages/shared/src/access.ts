// FR-ACC-1. Role, home and placing-authority checks from docs 04 §2.
// Row-level security repeats these limits in the database. The API calls
// assertAccess before it reads or writes.

import { type MvpRole } from "./roles";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const roleLabels: Record<MvpRole, string> = {
  residential_support_worker: "Residential support worker",
  shift_lead: "Shift lead",
  registered_manager: "Registered manager",
  responsible_individual: "Responsible individual",
  commissioner: "Commissioner",
  tenant_admin: "Tenant admin",
};

export type AccessActor = {
  role: MvpRole;
  homeIds: readonly string[];
  authorityId: string | null;
};

export type AccessTarget =
  | { kind: "home"; homeId: string }
  | { kind: "care"; homeId: string }
  | { kind: "shift_sign_off"; homeId: string }
  | { kind: "incident_review"; homeId: string }
  | { kind: "approval"; homeId: string }
  | { kind: "evidence"; homeId: string; authorityId: string; approved: boolean }
  | { kind: "authority"; authorityId: string }
  | { kind: "configuration" };

export type AccessDecision = "allow" | "deny";

export type AppPage =
  | "shift"
  | "homes"
  | "home"
  | "group"
  | "portal"
  | "users"
  | "profile"
  | "young_people"
  | "young_person"
  | "care_plan"
  | "risk_assessment"
  | "daily_logs"
  | "new_log"
  | "incidents"
  | "incident_detail"
  | "new_incident"
  | "missing"
  | "missing_detail"
  | "new_missing"
  | "medication"
  | "health_education"
  | "new_health_education"
  | "health_education_detail"
  | "key_work"
  | "new_key_work"
  | "key_work_detail"
  | "safeguarding"
  | "new_safeguarding"
  | "safeguarding_detail"
  | "handover"
  | "new_handover"
  | "handover_detail"
  | "tasks"
  | "new_task"
  | "staff"
  | "staff_profile"
  | "supervision"
  | "rota"
  | "data_import"
  | "courses"
  | "training_matrix"
  | "settings"
  | "readiness"
  | "standard_detail"
  | "actions"
  | "reg44"
  | "reg45"
  | "ai_drafts"
  | "ask"
  | "reports"
  | "evidence_packs"
  | "agreements"
  | "portal_requests"
  | "integrations"
  | "audit_log"
  | "my_learning";

export type PageCopy = { title: string; summary: string };

const capabilities: Record<MvpRole, readonly AccessTarget["kind"][]> = {
  residential_support_worker: ["home", "care"],
  shift_lead: ["home", "care", "shift_sign_off", "incident_review"],
  registered_manager: ["home", "care", "incident_review", "approval", "evidence"],
  responsible_individual: ["home", "care", "incident_review", "approval", "evidence", "authority"],
  commissioner: ["evidence", "authority"],
  tenant_admin: ["home", "authority", "configuration"],
};

export function decideAccess(actor: AccessActor, target: AccessTarget): AccessDecision {
  if (!capabilities[actor.role].includes(target.kind)) return "deny";

  if (target.kind === "configuration") return "allow";

  if (target.kind === "authority") {
    if (actor.role === "commissioner") {
      return sameId(actor.authorityId, target.authorityId) ? "allow" : "deny";
    }
    return "allow";
  }

  if (target.kind === "evidence" && actor.role === "commissioner") {
    if (
      !target.approved ||
      !isUuid(target.homeId) ||
      !sameId(actor.authorityId, target.authorityId)
    )
      return "deny";
    return "allow";
  }

  if (!("homeId" in target) || !isUuid(target.homeId)) return "deny";
  if (actor.role === "responsible_individual") return "allow";
  if (actor.role === "tenant_admin") return target.kind === "home" ? "allow" : "deny";
  return assignedHome(actor, target.homeId) ? "allow" : "deny";
}

export function canOpenPage(actor: AccessActor, page: AppPage, homeId?: string): boolean {
  if (page === "profile") return true;
  if (
    page === "young_people" ||
    page === "young_person" ||
    page === "care_plan" ||
    page === "risk_assessment" ||
    page === "daily_logs" ||
    page === "new_log" ||
    page === "incidents" ||
    page === "incident_detail" ||
    page === "new_incident" ||
    page === "missing" ||
    page === "missing_detail" ||
    page === "new_missing" ||
    page === "medication" ||
    page === "health_education" ||
    page === "new_health_education" ||
    page === "health_education_detail" ||
    page === "key_work" ||
    page === "new_key_work" ||
    page === "key_work_detail"
  ) {
    return (
      actor.role === "residential_support_worker" ||
      actor.role === "shift_lead" ||
      actor.role === "registered_manager" ||
      actor.role === "responsible_individual"
    );
  }
  if (page === "safeguarding" || page === "new_safeguarding" || page === "safeguarding_detail") {
    return (
      actor.role === "shift_lead" ||
      actor.role === "registered_manager" ||
      actor.role === "responsible_individual"
    );
  }
  if (page === "handover" || page === "new_handover" || page === "handover_detail") {
    return (
      actor.role === "residential_support_worker" ||
      actor.role === "shift_lead" ||
      actor.role === "registered_manager" ||
      actor.role === "responsible_individual"
    );
  }
  if (page === "tasks" || page === "new_task") {
    return (
      actor.role === "residential_support_worker" ||
      actor.role === "shift_lead" ||
      actor.role === "registered_manager" ||
      actor.role === "responsible_individual"
    );
  }
  if (page === "shift") {
    return actor.role === "residential_support_worker" || actor.role === "shift_lead";
  }
  if (page === "ask" || page === "my_learning") {
    return (
      actor.role === "residential_support_worker" ||
      actor.role === "shift_lead" ||
      actor.role === "registered_manager" ||
      actor.role === "responsible_individual"
    );
  }
  if (
    page === "homes" ||
    page === "staff" ||
    page === "staff_profile" ||
    page === "supervision" ||
    page === "rota" ||
    page === "courses" ||
    page === "training_matrix" ||
    page === "readiness" ||
    page === "standard_detail" ||
    page === "actions" ||
    page === "reg44" ||
    page === "reg45" ||
    page === "ai_drafts" ||
    page === "reports" ||
    page === "evidence_packs"
  ) {
    return actor.role === "registered_manager" || actor.role === "responsible_individual";
  }
  if (page === "home") {
    if (homeId === undefined) return false;
    const role = actor.role;
    const seesHouse =
      role === "registered_manager" || role === "shift_lead" || role === "responsible_individual";
    return seesHouse && decideAccess(actor, { kind: "home", homeId }) === "allow";
  }
  if (page === "group") return actor.role === "responsible_individual";
  if (page === "portal") return actor.role === "commissioner";
  if (page === "portal_requests") {
    return (
      actor.role === "commissioner" ||
      actor.role === "registered_manager" ||
      actor.role === "responsible_individual"
    );
  }
  if (page === "agreements") {
    return (
      actor.role === "commissioner" ||
      actor.role === "registered_manager" ||
      actor.role === "responsible_individual" ||
      actor.role === "tenant_admin"
    );
  }
  if (page === "audit_log") {
    return (
      actor.role === "registered_manager" ||
      actor.role === "responsible_individual" ||
      actor.role === "tenant_admin"
    );
  }
  if (page === "integrations") {
    return actor.role === "tenant_admin" || actor.role === "responsible_individual";
  }
  if (page === "data_import" || page === "settings") {
    return (
      actor.role === "tenant_admin" ||
      actor.role === "registered_manager" ||
      actor.role === "responsible_individual"
    );
  }
  return actor.role === "tenant_admin";
}

export function pageCopy(actor: AccessActor, page: AppPage, homeId?: string): PageCopy | null {
  if (!canOpenPage(actor, page, homeId)) return null;

  if (page === "shift" && actor.role === "residential_support_worker") {
    return {
      title: "My shift",
      summary:
        actor.homeIds.length === 1
          ? "You record care for the children in your home."
          : homeProblem(actor.homeIds.length),
    };
  }
  if (page === "shift") {
    return {
      title: "My shift",
      summary:
        actor.homeIds.length === 1
          ? "You record care for your home, sign off the shift and review incidents."
          : homeProblem(actor.homeIds.length),
    };
  }
  if (page === "homes" && actor.role === "registered_manager") {
    return { title: "Homes", summary: homesSummary(actor.homeIds.length) };
  }
  if (page === "homes") {
    return { title: "Homes", summary: "You oversee every home in this organisation." };
  }
  if (page === "staff" && actor.role === "registered_manager") {
    return {
      title: "Staff",
      summary: "People in your homes. Compliance is checked against workforce records.",
    };
  }
  if (page === "staff") {
    return {
      title: "Staff",
      summary: "People across every home. Compliance is checked against workforce records.",
    };
  }
  if (page === "staff_profile") {
    return {
      title: "Staff profile",
      summary: "DBS, qualifications, start and leave dates, and supervision due dates.",
    };
  }
  if (page === "supervision") {
    return {
      title: "Supervision",
      summary:
        "Monthly in the first six months, then every six weeks. Notes are encrypted and only shown to managers.",
    };
  }
  if (page === "rota") {
    return {
      title: "Rota & leave",
      summary:
        "Shifts for the week, leave requests, and CSV import from your rota tool. No optimisation.",
    };
  }
  if (page === "data_import") {
    return {
      title: "Data import",
      summary:
        "Bring records in from spreadsheets. Nothing goes live until you approve the checked batch.",
    };
  }
  if (page === "settings") {
    return {
      title: "Settings",
      summary:
        "Compliance thresholds and items that are overdue or due within 30 days. AI settings come later.",
    };
  }
  if (page === "courses") {
    return {
      title: "Courses & SCORM",
      summary: "Build the catalogue: upload SCORM packages and set who must complete them.",
    };
  }
  if (page === "training_matrix") {
    return {
      title: "Training matrix",
      summary:
        "Mandatory training by role. A pass issues a certificate. Expiry turns amber within 30 days, then red. Level 3 and Level 5 timescales are editable and not yet verified.",
    };
  }
  if (page === "reg45") {
    return {
      title: "Reg 45 review",
      summary: "A first draft by Quality Standard. Each evidence sentence names its source records.",
    };
  }
  if (page === "evidence_packs") {
    return {
      title: "Evidence packs",
      summary: "Build a pack from signed records, approve it, then share it with the placing authority.",
    };
  }
  if (page === "reports") {
    return {
      title: "Reports",
      summary: "One-click exports. Readiness is counts only and does not name children.",
    };
  }
  if (page === "ask") {
    return {
      title: "Ask Inkfish AI",
      summary: "Answers use signed records you can see. Each sentence cites those records, or it claims nothing.",
    };
  }
  if (page === "ai_drafts") {
    return {
      title: "AI drafts",
      summary: "Drafts wait here until a named person approves, edits or rejects them.",
    };
  }
  if (page === "reg44") {
    return {
      title: "Reg 44 visits",
      summary: "Monthly visits by the independent person, their reports, and your responses. You record the visit.",
    };
  }
  if (page === "actions") {
    return {
      title: "Actions",
      summary: "Opened when a check is red or amber, and closed when a later check is green.",
    };
  }
  if (page === "readiness" || page === "standard_detail") {
    return {
      title: page === "readiness" ? "Ofsted readiness" : "Standard detail",
      summary: "Each status shows the rule, the regulation and the source records.",
    };
  }
  if (page === "my_learning") {
    return {
      title: "My learning",
      summary: "Your courses play here. Progress, bookmarks and scores are saved as you go.",
    };
  }
  if (page === "home" && actor.role === "shift_lead") {
    return { title: "House dashboard", summary: "You lead the shift in this home." };
  }
  if (page === "home" && actor.role === "registered_manager") {
    return { title: "House dashboard", summary: "You manage this home." };
  }
  if (page === "home") {
    return { title: "House dashboard", summary: "You oversee every home in this organisation." };
  }
  if (page === "group") {
    return { title: "Group overview", summary: "You oversee every home in this organisation." };
  }
  if (page === "audit_log") {
    return {
      title: "Audit log",
      summary: "Who read or wrote what, by identifier. The export does not include record text.",
    };
  }
  if (page === "integrations") {
    return {
      title: "Integrations",
      summary: "API clients, webhooks and the MCP allow-list. Secrets are shown once and are not listed again.",
    };
  }
  if (page === "portal_requests") {
    return {
      title: "Requests",
      summary: "Ask about a pack that has been shared with you. The home replies here. This is not a placement referral.",
    };
  }
  if (page === "agreements") {
    return {
      title: "Agreements and access",
      summary: "Children's records stay closed until a signed data sharing agreement is on file. The agreement text is kept outside this product.",
    };
  }
  if (page === "portal") {
    return {
      title: "Commissioner overview",
      summary: "You see approved evidence for children placed by your authority.",
    };
  }
  if (page === "profile") {
    return {
      title: "Profile and security",
      summary: "Two-step verification is required. You sign in as yourself.",
    };
  }
  if (page === "young_people") {
    return {
      title: "Young people",
      summary: "People currently or formerly living in homes you can see.",
    };
  }
  if (page === "young_person") {
    return {
      title: "Young person record",
      summary: "Placement details and a chronology built from signed records.",
    };
  }
  if (page === "care_plan") {
    return {
      title: "Care and placement plan",
      summary: "Versioned care and placement plans with review dates.",
    };
  }
  if (page === "risk_assessment") {
    return {
      title: "Risk assessment",
      summary: "Versioned risk assessment with review dates and controls.",
    };
  }
  if (page === "daily_logs") {
    return {
      title: "Daily logs",
      summary:
        "Every entry is tagged to a Quality Standard. Signed logs cannot be changed, only added to.",
    };
  }
  if (page === "new_log") {
    return {
      title: "New daily log",
      summary: "Write the entry, tag at least one Quality Standard, then send for sign-off.",
    };
  }
  if (page === "incidents") {
    return {
      title: "Incidents",
      summary:
        "Incidents, physical interventions and notifiable events. Signed records cannot be changed, only added to.",
    };
  }
  if (page === "incident_detail") {
    return {
      title: "Incident",
      summary: "What happened, the notification trail and manager review.",
    };
  }
  if (page === "new_incident") {
    return {
      title: "Report incident",
      summary: "Record what happened. High severity and missing episodes need a Reg 40 trail.",
    };
  }
  if (page === "missing") {
    return {
      title: "Missing from care",
      summary:
        "Live episodes follow the agreed protocol. Every step is time-stamped for the record.",
    };
  }
  if (page === "missing_detail") {
    return {
      title: "Missing episode",
      summary: "Step-by-step protocol with timers. Every step is time-stamped for the record.",
    };
  }
  if (page === "new_missing") {
    return {
      title: "Start missing episode",
      summary: "Start the protocol as soon as the young person is missing from care.",
    };
  }
  if (page === "medication") {
    return {
      title: "Medication",
      summary:
        "Electronic MAR. Two signatures for every administration. Follow the prescriber's label and PRN protocol.",
    };
  }
  if (page === "health_education") {
    return {
      title: "Health & education",
      summary:
        "Appointments, health notes, attendance and education records for young people in your homes.",
    };
  }
  if (page === "new_health_education") {
    return {
      title: "New health or education note",
      summary:
        "Record a health appointment or education note. Dose and clinical advice stay with the clinician.",
    };
  }
  if (page === "health_education_detail") {
    return {
      title: "Health or education note",
      summary: "Review, submit or sign a health or education record.",
    };
  }
  if (page === "key_work") {
    return {
      title: "Family time & key work",
      summary: "Planned contact, key work sessions and what children tell us, in their words.",
    };
  }
  if (page === "new_key_work") {
    return {
      title: "New key work or family time",
      summary: "Record key work, family time or the young person's own words.",
    };
  }
  if (page === "key_work_detail") {
    return {
      title: "Key work or family time",
      summary: "Review, submit or sign a key work, family time or voice record.",
    };
  }
  if (page === "safeguarding") {
    return {
      title: "Safeguarding & complaints",
      summary:
        "Concerns, allegations and complaints. Restricted area. Flags alert named people, not a shared inbox.",
    };
  }
  if (page === "new_safeguarding") {
    return {
      title: "Record concern or complaint",
      summary: "Record a safeguarding concern or complaint. Concerns must alert named people.",
    };
  }
  if (page === "safeguarding_detail") {
    return {
      title: "Safeguarding or complaint",
      summary: "Review flags, referrals and progress. Every view is logged.",
    };
  }
  if (page === "handover") {
    return {
      title: "Shift handover",
      summary: "Close the shift with checks. A shift lead signs off (FR-REC-7).",
    };
  }
  if (page === "new_handover") {
    return {
      title: "Start handover",
      summary: "Summarise the house, list what is outstanding, and complete the checks.",
    };
  }
  if (page === "handover_detail") {
    return {
      title: "Handover",
      summary: "Review the summary and sign off when the shift lead is ready.",
    };
  }
  if (page === "tasks") {
    return {
      title: "Tasks & alerts",
      summary: "Work assigned to you, and alerts that need a named person.",
    };
  }
  if (page === "new_task") {
    return {
      title: "New task",
      summary: "Assign a task to someone in your home.",
    };
  }
  return {
    title: "Users and roles",
    summary: "You manage users, homes and settings. You do not see children's records.",
  };
}

export function landingFor(actor: AccessActor): { path: string } & PageCopy {
  if (actor.role === "registered_manager") {
    const onlyHome = actor.homeIds.length === 1 ? actor.homeIds[0] : undefined;
    if (onlyHome && canOpenPage(actor, "home", onlyHome)) {
      const copy = pageCopy(actor, "home", onlyHome);
      if (copy) return { path: `/homes/${onlyHome.toLowerCase()}`, ...copy };
    }
    const homes = pageCopy(actor, "homes");
    if (homes) return { path: "/homes", ...homes };
  }

  const page = landingPage(actor.role);
  const copy = pageCopy(actor, page);
  if (!copy) throw new Error("Landing is not available.");
  return { path: pagePath(page), ...copy };
}

function landingPage(role: MvpRole): AppPage {
  if (role === "residential_support_worker" || role === "shift_lead") return "shift";
  if (role === "responsible_individual") return "group";
  if (role === "commissioner") return "portal";
  if (role === "tenant_admin") return "users";
  return "homes";
}

function pagePath(page: AppPage): string {
  if (page === "shift") return "/shift";
  if (page === "handover" || page === "new_handover" || page === "handover_detail")
    return "/handover";
  if (page === "tasks" || page === "new_task") return "/tasks";
  if (page === "homes" || page === "home") return "/homes";
  if (page === "staff" || page === "staff_profile") return "/staff";
  if (page === "supervision") return "/supervision";
  if (page === "rota") return "/rota";
  if (page === "courses") return "/learning/courses";
  if (page === "training_matrix") return "/learning/matrix";
  if (page === "my_learning") return "/learning";
  if (page === "data_import") return "/admin/import";
  if (page === "settings") return "/admin/settings";
  if (page === "readiness" || page === "standard_detail") return "/quality";
  if (page === "actions") return "/actions";
  if (page === "reg44") return "/quality/reg44";
  if (page === "reg45") return "/quality/reg45";
  if (page === "ai_drafts") return "/ai/drafts";
  if (page === "ask") return "/ai";
  if (page === "reports") return "/admin/reports";
  if (page === "evidence_packs") return "/evidence-packs";
  if (page === "group") return "/group";
  if (page === "portal") return "/portal";
  if (page === "agreements") return "/portal/agreements";
  if (page === "portal_requests") return "/portal/requests";
  if (page === "integrations") return "/admin/integrations";
  if (page === "audit_log") return "/admin/audit";
  return "/admin/users";
}

function homesSummary(count: number): string {
  if (count === 1) return "You manage 1 home.";
  if (count === 2) return "You manage 2 homes.";
  return homeProblem(count);
}

function homeProblem(count: number): string {
  if (count === 0) return "You have no home assigned.";
  return "Your account has more homes than this role allows.";
}

function assignedHome(actor: AccessActor, homeId: string): boolean {
  const limit = actor.role === "registered_manager" ? 2 : 1;
  if (actor.homeIds.length === 0 || actor.homeIds.length > limit) return false;
  return actor.homeIds.some((id) => sameId(id, homeId));
}

function sameId(left: string | null, right: string): boolean {
  return (
    left !== null && isUuid(left) && isUuid(right) && left.toLowerCase() === right.toLowerCase()
  );
}

function isUuid(value: string): boolean {
  return uuidPattern.test(value);
}
