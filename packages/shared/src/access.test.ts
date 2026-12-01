import { describe, expect, it } from "vitest";
import { canOpenPage, decideAccess, landingFor, pageCopy, type AccessActor } from "./access";

const north = "00000000-0000-4000-8000-000000000301";
const south = "00000000-0000-4000-8000-000000000302";
const extra = "00000000-0000-4000-8000-000000000303";
const northCouncil = "00000000-0000-4000-8000-000000000311";
const southCouncil = "00000000-0000-4000-8000-000000000312";

function actor(
  partial: Omit<AccessActor, "homeIds" | "authorityId"> & Partial<AccessActor>,
): AccessActor {
  return {
    homeIds: partial.homeIds ?? [north],
    authorityId: partial.authorityId ?? null,
    role: partial.role,
  };
}

describe("role and scope access", () => {
  it("lets a support worker record care only in their one home", () => {
    const worker = actor({ role: "residential_support_worker" });
    expect(decideAccess(worker, { kind: "care", homeId: north })).toBe("allow");
    expect(decideAccess(worker, { kind: "care", homeId: south })).toBe("deny");
    expect(
      decideAccess(worker, {
        kind: "evidence",
        homeId: north,
        authorityId: northCouncil,
        approved: true,
      }),
    ).toBe("deny");
    expect(decideAccess(worker, { kind: "shift_sign_off", homeId: north })).toBe("deny");
    expect(decideAccess(worker, { kind: "configuration" })).toBe("deny");
    expect(
      decideAccess({ ...worker, homeIds: [north, south] }, { kind: "care", homeId: north }),
    ).toBe("deny");
    expect(decideAccess({ ...worker, homeIds: [] }, { kind: "care", homeId: north })).toBe("deny");
  });

  it("lets a shift lead sign off and review incidents in their home", () => {
    const lead = actor({ role: "shift_lead" });
    expect(decideAccess(lead, { kind: "shift_sign_off", homeId: north })).toBe("allow");
    expect(decideAccess(lead, { kind: "incident_review", homeId: north })).toBe("allow");
    expect(decideAccess(lead, { kind: "incident_review", homeId: south })).toBe("deny");
    expect(decideAccess(lead, { kind: "approval", homeId: north })).toBe("deny");
  });

  it("lets a registered manager work across at most two homes", () => {
    const manager = actor({ role: "registered_manager", homeIds: [north, south] });
    expect(
      decideAccess(manager, {
        kind: "evidence",
        homeId: north,
        authorityId: northCouncil,
        approved: false,
      }),
    ).toBe("allow");
    expect(decideAccess(manager, { kind: "approval", homeId: south })).toBe("allow");
    expect(decideAccess(manager, { kind: "care", homeId: extra })).toBe("deny");
    expect(decideAccess(manager, { kind: "authority", authorityId: northCouncil })).toBe("deny");
    expect(
      decideAccess({ ...manager, homeIds: [north, south, extra] }, { kind: "care", homeId: north }),
    ).toBe("deny");
  });

  it("lets a responsible individual oversee every home and no settings", () => {
    const individual = actor({ role: "responsible_individual", homeIds: [] });
    expect(decideAccess(individual, { kind: "care", homeId: south })).toBe("allow");
    expect(decideAccess(individual, { kind: "authority", authorityId: northCouncil })).toBe(
      "allow",
    );
    expect(decideAccess(individual, { kind: "configuration" })).toBe("deny");
    expect(decideAccess(individual, { kind: "shift_sign_off", homeId: north })).toBe("deny");
  });

  it("lets a commissioner see approved evidence for their own authority", () => {
    const commissioner = actor({ role: "commissioner", homeIds: [], authorityId: northCouncil });
    expect(
      decideAccess(commissioner, {
        kind: "evidence",
        homeId: north,
        authorityId: northCouncil,
        approved: true,
      }),
    ).toBe("allow");
    expect(
      decideAccess(commissioner, {
        kind: "evidence",
        homeId: north,
        authorityId: northCouncil,
        approved: false,
      }),
    ).toBe("deny");
    expect(
      decideAccess(commissioner, {
        kind: "evidence",
        homeId: north,
        authorityId: southCouncil,
        approved: true,
      }),
    ).toBe("deny");
    expect(decideAccess(commissioner, { kind: "care", homeId: north })).toBe("deny");
    expect(decideAccess(commissioner, { kind: "home", homeId: north })).toBe("deny");
    expect(decideAccess(commissioner, { kind: "authority", authorityId: northCouncil })).toBe(
      "allow",
    );
    expect(decideAccess(commissioner, { kind: "authority", authorityId: southCouncil })).toBe(
      "deny",
    );
    expect(
      decideAccess(
        { ...commissioner, authorityId: null },
        { kind: "evidence", homeId: north, authorityId: northCouncil, approved: true },
      ),
    ).toBe("deny");
  });

  it("keeps a tenant admin on configuration", () => {
    const admin = actor({ role: "tenant_admin", homeIds: [north] });
    expect(decideAccess(admin, { kind: "configuration" })).toBe("allow");
    expect(decideAccess(admin, { kind: "home", homeId: south })).toBe("allow");
    expect(decideAccess(admin, { kind: "care", homeId: north })).toBe("deny");
    expect(
      decideAccess(admin, {
        kind: "evidence",
        homeId: north,
        authorityId: northCouncil,
        approved: true,
      }),
    ).toBe("deny");
  });

  it("refuses an id that is not a uuid", () => {
    const manager = actor({ role: "registered_manager" });
    expect(decideAccess(manager, { kind: "home", homeId: "north-house" })).toBe("deny");
  });

  it("sends each role to its own landing", () => {
    expect(landingFor(actor({ role: "residential_support_worker" })).path).toBe("/shift");
    expect(landingFor(actor({ role: "shift_lead" })).title).toBe("My shift");
    expect(landingFor(actor({ role: "registered_manager" })).path).toBe(`/homes/${north}`);
    expect(landingFor(actor({ role: "registered_manager", homeIds: [north, south] })).path).toBe(
      "/homes",
    );
    expect(landingFor(actor({ role: "responsible_individual", homeIds: [] })).path).toBe("/group");
    expect(
      landingFor(actor({ role: "commissioner", homeIds: [], authorityId: northCouncil })).path,
    ).toBe("/portal");
    expect(landingFor(actor({ role: "tenant_admin", homeIds: [] })).path).toBe("/admin/users");
  });

  it("hides a house dashboard from a role that does not manage that home", () => {
    const worker = actor({ role: "residential_support_worker" });
    expect(canOpenPage(worker, "home", north)).toBe(false);
    expect(pageCopy(worker, "home", north)).toBeNull();
    expect(canOpenPage(actor({ role: "registered_manager" }), "home", south)).toBe(false);
    expect(canOpenPage(actor({ role: "shift_lead" }), "portal")).toBe(false);
    expect(pageCopy(actor({ role: "tenant_admin", homeIds: [] }), "users")?.summary).toContain(
      "do not see",
    );
    expect(canOpenPage(worker, "profile")).toBe(true);
    expect(
      canOpenPage(
        actor({ role: "commissioner", homeIds: [], authorityId: northCouncil }),
        "profile",
      ),
    ).toBe(true);
    expect(pageCopy(worker, "profile")?.title).toBe("Profile and security");
    expect(canOpenPage(worker, "young_people")).toBe(true);
    expect(canOpenPage(actor({ role: "tenant_admin", homeIds: [] }), "young_people")).toBe(false);
    expect(
      canOpenPage(
        actor({ role: "commissioner", homeIds: [], authorityId: northCouncil }),
        "young_person",
      ),
    ).toBe(false);
    expect(pageCopy(worker, "young_people")?.title).toBe("Young people");
    expect(canOpenPage(worker, "care_plan")).toBe(true);
    expect(canOpenPage(worker, "risk_assessment")).toBe(true);
    expect(canOpenPage(actor({ role: "tenant_admin", homeIds: [] }), "care_plan")).toBe(false);
    expect(pageCopy(worker, "care_plan")?.title).toBe("Care and placement plan");
    expect(pageCopy(worker, "risk_assessment")?.title).toBe("Risk assessment");
    expect(canOpenPage(worker, "daily_logs")).toBe(true);
    expect(canOpenPage(worker, "new_log")).toBe(true);
    expect(canOpenPage(actor({ role: "tenant_admin", homeIds: [] }), "daily_logs")).toBe(false);
    expect(pageCopy(worker, "daily_logs")?.title).toBe("Daily logs");
    expect(pageCopy(worker, "new_log")?.title).toBe("New daily log");
    expect(canOpenPage(worker, "incidents")).toBe(true);
    expect(canOpenPage(worker, "new_incident")).toBe(true);
    expect(canOpenPage(worker, "incident_detail")).toBe(true);
    expect(canOpenPage(actor({ role: "tenant_admin", homeIds: [] }), "incidents")).toBe(false);
    expect(pageCopy(worker, "incidents")?.title).toBe("Incidents");
    expect(canOpenPage(worker, "missing")).toBe(true);
    expect(canOpenPage(worker, "new_missing")).toBe(true);
    expect(pageCopy(worker, "missing")?.title).toBe("Missing from care");
    expect(canOpenPage(worker, "medication")).toBe(true);
    expect(pageCopy(worker, "medication")?.title).toBe("Medication");
    expect(canOpenPage(worker, "health_education")).toBe(true);
    expect(pageCopy(worker, "health_education")?.title).toBe("Health & education");
    expect(canOpenPage(worker, "key_work")).toBe(true);
    expect(pageCopy(worker, "key_work")?.title).toBe("Family time & key work");
    expect(canOpenPage(worker, "safeguarding")).toBe(false);
    expect(canOpenPage(actor({ role: "shift_lead", homeIds: [north] }), "safeguarding")).toBe(true);
    expect(
      pageCopy(actor({ role: "registered_manager", homeIds: [north] }), "safeguarding")?.title,
    ).toBe("Safeguarding & complaints");
    expect(canOpenPage(worker, "handover")).toBe(true);
    expect(canOpenPage(worker, "tasks")).toBe(true);
    expect(canOpenPage(actor({ role: "registered_manager", homeIds: [north] }), "tasks")).toBe(
      true,
    );
    expect(pageCopy(worker, "handover")?.title).toBe("Shift handover");
    expect(pageCopy(worker, "tasks")?.title).toBe("Tasks & alerts");
    expect(canOpenPage(worker, "staff")).toBe(false);
    expect(canOpenPage(actor({ role: "shift_lead", homeIds: [north] }), "staff")).toBe(false);
    expect(canOpenPage(actor({ role: "registered_manager", homeIds: [north] }), "staff")).toBe(
      true,
    );
    expect(
      canOpenPage(actor({ role: "responsible_individual", homeIds: [] }), "staff_profile"),
    ).toBe(true);
    expect(pageCopy(actor({ role: "registered_manager", homeIds: [north] }), "staff")?.title).toBe(
      "Staff",
    );
    expect(
      pageCopy(actor({ role: "responsible_individual", homeIds: [] }), "staff_profile")?.summary,
    ).toContain("DBS");
    expect(canOpenPage(worker, "supervision")).toBe(false);
    expect(
      canOpenPage(actor({ role: "registered_manager", homeIds: [north] }), "supervision"),
    ).toBe(true);
    expect(
      pageCopy(actor({ role: "registered_manager", homeIds: [north] }), "supervision")?.title,
    ).toBe("Supervision");
    expect(canOpenPage(worker, "rota")).toBe(false);
    expect(canOpenPage(actor({ role: "registered_manager", homeIds: [north] }), "rota")).toBe(true);
    expect(pageCopy(actor({ role: "registered_manager", homeIds: [north] }), "rota")?.title).toBe(
      "Rota & leave",
    );
    expect(canOpenPage(worker, "data_import")).toBe(false);
    expect(canOpenPage(actor({ role: "tenant_admin", homeIds: [] }), "data_import")).toBe(true);
    expect(
      canOpenPage(actor({ role: "registered_manager", homeIds: [north] }), "data_import"),
    ).toBe(true);
    expect(pageCopy(actor({ role: "tenant_admin", homeIds: [] }), "data_import")?.title).toBe(
      "Data import",
    );
    expect(canOpenPage(worker, "settings")).toBe(false);
    expect(canOpenPage(actor({ role: "registered_manager", homeIds: [north] }), "settings")).toBe(
      true,
    );
    expect(pageCopy(actor({ role: "tenant_admin", homeIds: [] }), "settings")?.title).toBe(
      "Settings",
    );
    expect(canOpenPage(worker, "readiness")).toBe(false);
    expect(canOpenPage(actor({ role: "registered_manager", homeIds: [north] }), "readiness")).toBe(
      true,
    );
    expect(
      pageCopy(actor({ role: "responsible_individual", homeIds: [] }), "standard_detail")?.title,
    ).toBe("Standard detail");
    expect(canOpenPage(worker, "courses")).toBe(false);
    expect(canOpenPage(actor({ role: "registered_manager", homeIds: [north] }), "courses")).toBe(
      true,
    );
    expect(
      pageCopy(actor({ role: "registered_manager", homeIds: [north] }), "courses")?.title,
    ).toBe("Courses & SCORM");
    expect(canOpenPage(worker, "training_matrix")).toBe(false);
    expect(
      canOpenPage(actor({ role: "registered_manager", homeIds: [north] }), "training_matrix"),
    ).toBe(true);
    expect(
      pageCopy(actor({ role: "registered_manager", homeIds: [north] }), "training_matrix")?.title,
    ).toBe("Training matrix");
    expect(canOpenPage(worker, "my_learning")).toBe(true);
    expect(
      canOpenPage(
        actor({ role: "commissioner", homeIds: [], authorityId: northCouncil }),
        "my_learning",
      ),
    ).toBe(false);
    expect(pageCopy(worker, "my_learning")?.title).toBe("My learning");
  });
});
