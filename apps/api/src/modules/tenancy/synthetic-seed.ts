// T-018. NFR-6. DECISION-4.
// Synthetic local organisation only. Invented names and codes. Not Compass House
// or any real child, staff member or council. The migration owner runs this so
// row-level security does not block the first insert.

import type { Client } from "pg";
import {
  encryptSearchable,
  encryptUtf8,
  newTenantKeyMaterial,
  openTenantKeys,
} from "../child/public";
import { seedFrameworkPack } from "../compliance/public";

/** Stable ids in the 020x stub range and the 070x seed range. */
export const syntheticIds = {
  tenant: "00000000-0000-4000-8000-000000000202",
  exampleHouse: "00000000-0000-4000-8000-000000000203",
  harbourHouse: "00000000-0000-4000-8000-000000000701",
  meridianAuthority: "00000000-0000-4000-8000-000000000702",
  rivermeadAuthority: "00000000-0000-4000-8000-000000000703",
  meridianAgreement: "00000000-0000-4000-8000-000000000704",
  rivermeadAgreement: "00000000-0000-4000-8000-000000000705",
  registeredManager: "00000000-0000-4000-8000-000000000201",
  tenantAdmin: "00000000-0000-4000-8000-000000000211",
  supportWorker: "00000000-0000-4000-8000-000000000706",
  shiftLead: "00000000-0000-4000-8000-000000000707",
  responsibleIndividual: "00000000-0000-4000-8000-000000000708",
  commissioner: "00000000-0000-4000-8000-000000000709",
  roleRegisteredManager: "00000000-0000-4000-8000-000000000710",
  roleTenantAdmin: "00000000-0000-4000-8000-000000000711",
  roleSupportWorker: "00000000-0000-4000-8000-000000000712",
  roleShiftLead: "00000000-0000-4000-8000-000000000713",
  roleResponsibleIndividual: "00000000-0000-4000-8000-000000000714",
  roleCommissioner: "00000000-0000-4000-8000-000000000715",
  childAvery: "00000000-0000-4000-8000-000000000720",
  childJamie: "00000000-0000-4000-8000-000000000721",
  placementAvery: "00000000-0000-4000-8000-000000000722",
  placementJamie: "00000000-0000-4000-8000-000000000723",
  recordAvery: "00000000-0000-4000-8000-000000000724",
  versionAvery: "00000000-0000-4000-8000-000000000725",
  standardAvery: "00000000-0000-4000-8000-000000000726",
  planCareAveryV1: "00000000-0000-4000-8000-000000000727",
  planCareAveryV2: "00000000-0000-4000-8000-000000000728",
  planPlacementAveryV1: "00000000-0000-4000-8000-000000000729",
  planRiskAveryV1: "00000000-0000-4000-8000-000000000730",
  planRiskAveryV2: "00000000-0000-4000-8000-000000000731",
  incidentJamie: "00000000-0000-4000-8000-000000000732",
  incidentJamieVersion: "00000000-0000-4000-8000-000000000733",
  incidentJamieNotifyOfsted: "00000000-0000-4000-8000-000000000734",
  incidentJamieNotifyLa: "00000000-0000-4000-8000-000000000737",
  incidentJamieNotifyPolice: "00000000-0000-4000-8000-000000000738",
  physicalAvery: "00000000-0000-4000-8000-000000000735",
  physicalAveryVersion: "00000000-0000-4000-8000-000000000736",
  missingJamie: "00000000-0000-4000-8000-000000000739",
  missingJamieVersion: "00000000-0000-4000-8000-00000000073a",
  // T-029 medication MAR samples
  medAveryMorningMon: "00000000-0000-4000-8000-000000000740",
  medAveryMorningMonVersion: "00000000-0000-4000-8000-000000000741",
  medAveryEveningMon: "00000000-0000-4000-8000-000000000742",
  medAveryEveningMonVersion: "00000000-0000-4000-8000-000000000743",
  medAveryMorningTue: "00000000-0000-4000-8000-000000000744",
  medAveryMorningTueVersion: "00000000-0000-4000-8000-000000000745",
  medAveryEveningTue: "00000000-0000-4000-8000-000000000746",
  medAveryEveningTueVersion: "00000000-0000-4000-8000-000000000747",
  medAveryMorningWed: "00000000-0000-4000-8000-000000000748",
  medAveryMorningWedVersion: "00000000-0000-4000-8000-000000000749",
  medAveryPrnWed: "00000000-0000-4000-8000-00000000074a",
  medAveryPrnWedVersion: "00000000-0000-4000-8000-00000000074b",
  medAveryDueThu: "00000000-0000-4000-8000-00000000074c",
  medAveryDueThuVersion: "00000000-0000-4000-8000-00000000074d",
  medAveryError: "00000000-0000-4000-8000-00000000074e",
  medAveryErrorVersion: "00000000-0000-4000-8000-00000000074f",
  medJamieGiven: "00000000-0000-4000-8000-000000000750",
  medJamieGivenVersion: "00000000-0000-4000-8000-000000000751",
  // T-030 health, education, key work, family time, voice
  healthAvery: "00000000-0000-4000-8000-000000000752",
  healthAveryVersion: "00000000-0000-4000-8000-000000000753",
  educationJamie: "00000000-0000-4000-8000-000000000754",
  educationJamieVersion: "00000000-0000-4000-8000-000000000755",
  keyWorkJamie: "00000000-0000-4000-8000-000000000756",
  keyWorkJamieVersion: "00000000-0000-4000-8000-000000000757",
  familyAvery: "00000000-0000-4000-8000-000000000758",
  familyAveryVersion: "00000000-0000-4000-8000-000000000759",
  voiceJamie: "00000000-0000-4000-8000-00000000075a",
  voiceJamieVersion: "00000000-0000-4000-8000-00000000075b",
  // T-031 safeguarding concerns and complaints
  concernJamie: "00000000-0000-4000-8000-00000000075c",
  concernJamieVersion: "00000000-0000-4000-8000-00000000075d",
  concernJamieFlagRm: "00000000-0000-4000-8000-00000000075e",
  concernJamieFlagRi: "00000000-0000-4000-8000-00000000075f",
  complaintAvery: "00000000-0000-4000-8000-000000000760",
  complaintAveryVersion: "00000000-0000-4000-8000-000000000761",
  // T-032 handover and staff tasks
  handoverExample: "00000000-0000-4000-8000-000000000762",
  handoverExampleVersion: "00000000-0000-4000-8000-000000000763",
  taskReturnInterview: "00000000-0000-4000-8000-000000000764",
  taskViewsJamie: "00000000-0000-4000-8000-000000000765",
  // T-041 staff profiles
  staffMemberRm: "00000000-0000-4000-8000-000000000766",
  staffMemberLead: "00000000-0000-4000-8000-000000000767",
  staffMemberRsw: "00000000-0000-4000-8000-000000000768",
  staffMemberRi: "00000000-0000-4000-8000-000000000769",
  qualRmL5: "00000000-0000-4000-8000-00000000076a",
  qualRswL3: "00000000-0000-4000-8000-00000000076b",
  qualLeadL3: "00000000-0000-4000-8000-00000000076c",
  supervisionRsw: "00000000-0000-4000-8000-00000000076d",
  // T-043 rota and leave
  shiftRswMon: "00000000-0000-4000-8000-00000000076e",
  shiftLeadMon: "00000000-0000-4000-8000-00000000076f",
  shiftRswTue: "00000000-0000-4000-8000-000000000770",
  leaveRswSubmitted: "00000000-0000-4000-8000-000000000771",
  leaveLeadApproved: "00000000-0000-4000-8000-000000000772",
} as const;

export const syntheticOrganisation = {
  name: "Example Care",
  plan: "starter",
  homes: [
    {
      id: syntheticIds.exampleHouse,
      name: "Example House",
      ofstedUrn: "9991001",
      capacity: 2,
      registeredManagerUserId: syntheticIds.registeredManager,
      statementOfPurposeDoc: "Statement of purpose for Example House.",
    },
    {
      id: syntheticIds.harbourHouse,
      name: "Harbour House",
      ofstedUrn: "9991002",
      capacity: 1,
      registeredManagerUserId: null,
      statementOfPurposeDoc: null,
    },
  ],
  authorities: [
    {
      id: syntheticIds.meridianAuthority,
      name: "Meridian Council",
      laCode: "E9901",
      agreementId: syntheticIds.meridianAgreement,
    },
    {
      id: syntheticIds.rivermeadAuthority,
      name: "Rivermead Council",
      laCode: "E9902",
      agreementId: syntheticIds.rivermeadAgreement,
    },
  ],
  people: [
    {
      id: syntheticIds.registeredManager,
      name: "Alex Morgan",
      email: "alex.morgan@example.test",
      role: "registered_manager" as const,
      scopeType: "home" as const,
      scopeId: syntheticIds.exampleHouse,
      roleAssignmentId: syntheticIds.roleRegisteredManager,
    },
    {
      id: syntheticIds.tenantAdmin,
      name: "Jordan Hale",
      email: "jordan.hale@example.test",
      role: "tenant_admin" as const,
      scopeType: "tenant" as const,
      scopeId: syntheticIds.tenant,
      roleAssignmentId: syntheticIds.roleTenantAdmin,
    },
    {
      id: syntheticIds.supportWorker,
      name: "Pat Ellison",
      email: "pat.ellison@example.test",
      role: "residential_support_worker" as const,
      scopeType: "home" as const,
      scopeId: syntheticIds.exampleHouse,
      roleAssignmentId: syntheticIds.roleSupportWorker,
    },
    {
      id: syntheticIds.shiftLead,
      name: "Robin Shaw",
      email: "robin.shaw@example.test",
      role: "shift_lead" as const,
      scopeType: "home" as const,
      scopeId: syntheticIds.exampleHouse,
      roleAssignmentId: syntheticIds.roleShiftLead,
    },
    {
      id: syntheticIds.responsibleIndividual,
      name: "Quinn Avery",
      email: "quinn.avery@example.test",
      role: "responsible_individual" as const,
      scopeType: "tenant" as const,
      scopeId: syntheticIds.tenant,
      roleAssignmentId: syntheticIds.roleResponsibleIndividual,
    },
    {
      id: syntheticIds.commissioner,
      name: "Blair Kent",
      email: "blair.kent@example.test",
      role: "commissioner" as const,
      scopeType: "authority" as const,
      scopeId: syntheticIds.meridianAuthority,
      roleAssignmentId: syntheticIds.roleCommissioner,
    },
  ],
} as const;

const validFrom = "2026-01-01T00:00:00.000Z";
const signedAt = "2026-02-01T00:00:00.000Z";

/** Writes the synthetic tenant as the migration owner. Safe to run more than once. */
export async function applySyntheticSeed(owner: Client): Promise<void> {
  await owner.query(
    `
      INSERT INTO tenant (id, tenant_id, name, plan, region)
      VALUES ($1, $1, $2, $3, 'eu-west-2')
      ON CONFLICT (id) DO UPDATE
        SET name = EXCLUDED.name,
            plan = EXCLUDED.plan,
            region = EXCLUDED.region,
            updated_at = now()
    `,
    [syntheticIds.tenant, syntheticOrganisation.name, syntheticOrganisation.plan],
  );

  for (const person of syntheticOrganisation.people) {
    await owner.query(
      `
        INSERT INTO app_user (id, tenant_id, email, name, status, mfa_enrolled)
        VALUES ($1, $2, $3, $4, 'active', true)
        ON CONFLICT (id) DO UPDATE
          SET tenant_id = EXCLUDED.tenant_id,
              email = EXCLUDED.email,
              name = EXCLUDED.name,
              status = EXCLUDED.status,
              mfa_enrolled = EXCLUDED.mfa_enrolled,
              updated_at = now()
      `,
      [person.id, syntheticIds.tenant, person.email, person.name],
    );
  }

  for (const home of syntheticOrganisation.homes) {
    await owner.query(
      `
        INSERT INTO home (
          id, tenant_id, name, ofsted_urn, capacity, rm_user_id, statement_of_purpose_doc
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (id) DO UPDATE
          SET tenant_id = EXCLUDED.tenant_id,
              name = EXCLUDED.name,
              ofsted_urn = EXCLUDED.ofsted_urn,
              capacity = EXCLUDED.capacity,
              rm_user_id = EXCLUDED.rm_user_id,
              statement_of_purpose_doc = EXCLUDED.statement_of_purpose_doc,
              updated_at = now()
      `,
      [
        home.id,
        syntheticIds.tenant,
        home.name,
        home.ofstedUrn,
        home.capacity,
        home.registeredManagerUserId,
        home.statementOfPurposeDoc,
      ],
    );
  }

  for (const authority of syntheticOrganisation.authorities) {
    await owner.query(
      `
        INSERT INTO authority (id, tenant_id, name, la_code)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (id) DO UPDATE
          SET tenant_id = EXCLUDED.tenant_id,
              name = EXCLUDED.name,
              la_code = EXCLUDED.la_code,
              updated_at = now()
      `,
      [authority.id, syntheticIds.tenant, authority.name, authority.laCode],
    );
    await owner.query(
      `
        INSERT INTO data_sharing_agreement (
          id, tenant_id, authority_id, signed_at, document
        )
        VALUES ($1, $2, $3, $4::timestamptz, $5)
        ON CONFLICT (id) DO UPDATE
          SET tenant_id = EXCLUDED.tenant_id,
              authority_id = EXCLUDED.authority_id,
              signed_at = EXCLUDED.signed_at,
              document = EXCLUDED.document,
              updated_at = now()
      `,
      [
        authority.agreementId,
        syntheticIds.tenant,
        authority.id,
        signedAt,
        `Data sharing agreement with ${authority.name}.`,
      ],
    );
  }

  for (const person of syntheticOrganisation.people) {
    await owner.query(
      `
        INSERT INTO role_assignment (
          id, tenant_id, user_id, role, scope_type, scope_id, valid_from
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz)
        ON CONFLICT (id) DO UPDATE
          SET tenant_id = EXCLUDED.tenant_id,
              user_id = EXCLUDED.user_id,
              role = EXCLUDED.role,
              scope_type = EXCLUDED.scope_type,
              scope_id = EXCLUDED.scope_id,
              valid_from = EXCLUDED.valid_from,
              valid_to = NULL,
              updated_at = now()
      `,
      [
        person.roleAssignmentId,
        syntheticIds.tenant,
        person.id,
        person.role,
        person.scopeType,
        person.scopeId,
        validFrom,
      ],
    );
  }

  await seedSyntheticChildren(owner);
  await seedFrameworkPack(owner, syntheticIds.tenant);
}

async function seedSyntheticChildren(owner: Client) {
  const material = newTenantKeyMaterial();
  await owner.query(
    `
      INSERT INTO tenant_data_key (tenant_id, key_version, wrapped_data_key, wrapped_blind_key)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (tenant_id) DO UPDATE
        SET key_version = EXCLUDED.key_version,
            wrapped_data_key = EXCLUDED.wrapped_data_key,
            wrapped_blind_key = EXCLUDED.wrapped_blind_key,
            updated_at = now()
    `,
    [syntheticIds.tenant, material.keyVersion, material.wrappedDataKey, material.wrappedBlindKey],
  );

  const keys = {
    dataKey: material.dataKey,
    blindKey: material.blindKey,
    keyVersion: material.keyVersion,
  };

  const children = [
    {
      id: syntheticIds.childAvery,
      pseudonymousId: "YP-1001",
      legalName: "Avery Cole",
      preferredName: "Avery",
      dob: "2012-05-14",
      legalStatus: "section_20",
      admittedAt: "2026-01-06T00:00:00.000Z",
      homeId: syntheticIds.exampleHouse,
      placementId: syntheticIds.placementAvery,
      authorityId: syntheticIds.meridianAuthority,
      placedAt: "2026-01-06T00:00:00.000Z",
    },
    {
      id: syntheticIds.childJamie,
      pseudonymousId: "YP-1002",
      legalName: "Jamie North",
      preferredName: "Jamie",
      dob: "2014-09-02",
      legalStatus: "looked_after",
      admittedAt: "2026-01-20T00:00:00.000Z",
      homeId: syntheticIds.exampleHouse,
      placementId: syntheticIds.placementJamie,
      authorityId: syntheticIds.rivermeadAuthority,
      placedAt: "2026-01-20T00:00:00.000Z",
    },
  ] as const;

  for (const child of children) {
    const legal = encryptSearchable(child.legalName, keys);
    const preferred = encryptSearchable(child.preferredName, keys);
    const dob = encryptSearchable(child.dob, keys);
    await owner.query(
      `
        INSERT INTO child (
          id, tenant_id, home_id, pseudonymous_id,
          legal_name_enc, legal_name_blind, preferred_name_enc, preferred_name_blind,
          dob_enc, dob_blind, legal_status, admitted_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::timestamptz)
        ON CONFLICT (id) DO UPDATE
          SET home_id = EXCLUDED.home_id,
              pseudonymous_id = EXCLUDED.pseudonymous_id,
              legal_name_enc = EXCLUDED.legal_name_enc,
              legal_name_blind = EXCLUDED.legal_name_blind,
              preferred_name_enc = EXCLUDED.preferred_name_enc,
              preferred_name_blind = EXCLUDED.preferred_name_blind,
              dob_enc = EXCLUDED.dob_enc,
              dob_blind = EXCLUDED.dob_blind,
              legal_status = EXCLUDED.legal_status,
              admitted_at = EXCLUDED.admitted_at,
              left_at = NULL,
              updated_at = now()
      `,
      [
        child.id,
        syntheticIds.tenant,
        child.homeId,
        child.pseudonymousId,
        legal.ciphertext,
        legal.blind,
        preferred.ciphertext,
        preferred.blind,
        dob.ciphertext,
        dob.blind,
        child.legalStatus,
        child.admittedAt,
      ],
    );
    await owner.query(
      `
        INSERT INTO placement (id, tenant_id, child_id, authority_id, started_at)
        VALUES ($1, $2, $3, $4, $5::timestamptz)
        ON CONFLICT (id) DO UPDATE
          SET authority_id = EXCLUDED.authority_id,
              started_at = EXCLUDED.started_at,
              ended_at = NULL,
              updated_at = now()
      `,
      [child.placementId, syntheticIds.tenant, child.id, child.authorityId, child.placedAt],
    );
  }

  const careV1 = JSON.stringify({
    sections: [
      {
        id: "about_me",
        title: "About me",
        status: "done",
        note: "Written with Avery",
        goingWell: "Enjoys cooking on Sundays.",
        worries: "",
        actions: "Keep Sunday cooking as a regular activity.",
      },
    ],
    targets: [{ target: "Attend school every day", measure: "Attendance", status: "on_track" }],
  });
  const careV2 = JSON.stringify({
    sections: [
      {
        id: "about_me",
        title: "About me",
        status: "done",
        note: "Written with Avery",
        goingWell: "Enjoys cooking on Sundays.",
        worries: "",
        actions: "Keep Sunday cooking as a regular activity.",
      },
      {
        id: "emotional",
        title: "Emotional and behavioural wellbeing",
        status: "review",
        note: "Updated after school routine",
        goingWell: "Uses the garden to regulate. Asks for a quiet space when upset.",
        worries: "Leaves the home when overwhelmed after school.",
        actions: "Offer a decompression routine at 15:30. Key work twice a week.",
      },
      {
        id: "staying_safe",
        title: "Staying safe",
        status: "update",
        note: "Links to risk assessment",
        goingWell: "Knows who to call if worried.",
        worries: "Night-time checks need reviewing.",
        actions: "Align with the current risk assessment.",
      },
    ],
    targets: [
      { target: "Attend school every day", measure: "Attendance", status: "on_track" },
      { target: "Use regulation plan before leaving", measure: "Episodes per month", status: "behind" },
      { target: "Weekly call with Nan", measure: "Calls held", status: "on_track" },
    ],
  });
  const placementV1 = JSON.stringify({
    purpose: "Stable home with clear routines while Avery finishes year 10.",
    matchingNotes: "Example House can offer a quiet bedroom and garden space.",
    reviewNotes: "Placement review due with Meridian Council.",
  });
  const riskV1 = JSON.stringify({
    risks: [
      {
        title: "Going missing",
        likelihood: "medium",
        impact: "high",
        rating: "medium",
        controls: "Trusted adults list · phone check-ins",
        owner: "Registered manager",
        reviewCadence: "Monthly",
      },
    ],
    missingSteps: [
      { step: "Search home and garden", timing: "Within 5 minutes" },
      { step: "Call Avery and trusted adults", timing: "Immediately after the search" },
    ],
    changeSummary: "First risk assessment on admission.",
  });
  const riskV2 = JSON.stringify({
    risks: [
      {
        title: "Going missing",
        likelihood: "high",
        impact: "high",
        rating: "high",
        controls: "Door alarm · 30-minute night checks · decompression routine",
        owner: "Registered manager",
        reviewCadence: "Weekly",
      },
      {
        title: "Online safety",
        likelihood: "medium",
        impact: "medium",
        rating: "medium",
        controls: "Filtered wifi · weekly check-in",
        owner: "Key worker",
        reviewCadence: "Monthly",
      },
      {
        title: "Peer conflict in home",
        likelihood: "low",
        impact: "medium",
        rating: "low",
        controls: "Separate spaces plan",
        owner: "Shift lead",
        reviewCadence: "Monthly",
      },
    ],
    missingSteps: [
      { step: "Search home and garden", timing: "Within 5 minutes" },
      { step: "Call Avery and trusted adults", timing: "Numbers in the protocol" },
      { step: "Report to police (101 or 999)", timing: "Within 15 minutes at night" },
      { step: "Inform EDT and the registered manager on call", timing: "Immediately after police" },
    ],
    changeSummary:
      "Missing risk raised from medium to high after two recent episodes. New controls: door alarm at night, 30-minute checks for 14 days, and a 15:30 decompression routine.",
  });

  const plans = [
    {
      id: syntheticIds.planCareAveryV1,
      type: "care",
      version: 1,
      reviewDue: "2026-02-04",
      document: careV1,
      createdAt: "2026-01-06T10:00:00.000Z",
    },
    {
      id: syntheticIds.planCareAveryV2,
      type: "care",
      version: 2,
      reviewDue: "2026-12-18",
      document: careV2,
      createdAt: "2026-02-04T10:00:00.000Z",
    },
    {
      id: syntheticIds.planPlacementAveryV1,
      type: "placement",
      version: 1,
      reviewDue: "2027-01-06",
      document: placementV1,
      createdAt: "2026-01-06T10:30:00.000Z",
    },
    {
      id: syntheticIds.planRiskAveryV1,
      type: "risk",
      version: 1,
      reviewDue: "2026-02-10",
      document: riskV1,
      createdAt: "2026-01-06T11:00:00.000Z",
    },
    {
      id: syntheticIds.planRiskAveryV2,
      type: "risk",
      version: 2,
      reviewDue: "2026-12-04",
      document: riskV2,
      createdAt: "2026-02-17T09:10:00.000Z",
    },
  ] as const;

  for (const plan of plans) {
    await owner.query(
      `
        INSERT INTO plan (id, tenant_id, child_id, type, version, review_due, document, created_at, created_by)
        VALUES ($1, $2, $3, $4, $5, $6::date, $7, $8::timestamptz, $9)
        ON CONFLICT (id) DO UPDATE
          SET type = EXCLUDED.type,
              version = EXCLUDED.version,
              review_due = EXCLUDED.review_due,
              document = EXCLUDED.document,
              created_at = EXCLUDED.created_at,
              updated_at = now()
      `,
      [
        plan.id,
        syntheticIds.tenant,
        syntheticIds.childAvery,
        plan.type,
        plan.version,
        plan.reviewDue,
        plan.document,
        plan.createdAt,
        syntheticIds.registeredManager,
      ],
    );
  }

  await seedIncidentRecords(owner);
  await seedMedicationRecords(owner);
  await seedCareNoteRecords(owner);
  await seedSafeguardingRecords(owner);
  await seedShiftWorkRecords(owner);
  await seedWorkforceProfiles(owner);
  await seedRotaAndLeave(owner);

  const existingRecord = await owner.query<{ status: string }>(
    `SELECT status FROM care_record WHERE id = $1`,
    [syntheticIds.recordAvery],
  );
  if (existingRecord.rows[0]?.status === "signed") {
    return;
  }

  const body = JSON.stringify({
    what_happened: "Walked to the park after tea.",
    child_words: "I liked the ducks.",
    staff_present: "Pat Ellison",
  });
  await owner.query(
    `
      INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version
      )
      VALUES ($1, $2, $3, $4, $5, 'daily_log', 'draft', $6::timestamptz, 0)
      ON CONFLICT (id) DO UPDATE
        SET status = 'draft',
            signed_at = NULL,
            signed_by = NULL,
            current_version = 0,
            updated_at = now()
      WHERE care_record.status <> 'signed'
    `,
    [
      syntheticIds.recordAvery,
      syntheticIds.tenant,
      syntheticIds.childAvery,
      syntheticIds.exampleHouse,
      syntheticIds.supportWorker,
      "2026-02-18T18:30:00.000Z",
    ],
  );
  await owner.query(`DELETE FROM record_standard WHERE record_id = $1`, [syntheticIds.recordAvery]);
  await owner.query(`DELETE FROM record_version WHERE record_id = $1`, [syntheticIds.recordAvery]);
  await owner.query(
    `
      INSERT INTO record_standard (id, tenant_id, record_id, standard_code)
      VALUES ($1, $2, $3, 'QS1')
    `,
    [syntheticIds.standardAvery, syntheticIds.tenant, syntheticIds.recordAvery],
  );
  await owner.query(
    `
      INSERT INTO record_version (id, tenant_id, record_id, version, body, created_by)
      VALUES ($1, $2, $3, 1, $4::jsonb, $5)
    `,
    [
      syntheticIds.versionAvery,
      syntheticIds.tenant,
      syntheticIds.recordAvery,
      body,
      syntheticIds.supportWorker,
    ],
  );
  await owner.query(
    `
      UPDATE care_record
      SET status = 'signed',
          signed_at = $2::timestamptz,
          signed_by = $3,
          current_version = 1
      WHERE id = $1
        AND status <> 'signed'
    `,
    [syntheticIds.recordAvery, "2026-02-18T19:00:00.000Z", syntheticIds.supportWorker],
  );
}

/** T-027. Synthetic incident, physical intervention and Reg 40 trail. */
async function seedIncidentRecords(owner: Client) {
  const incidentBody = JSON.stringify({
    what_happened:
      "Jamie left by the front door after the door alarm. Staff searched the street, called him, then reported to police under the protocol. He returned unharmed.",
    severity: "high",
    location: "Example House · front door",
    actions_taken: "Search, call, police report, breakfast offered, school attended.",
    people_notified: "Police, registered manager on call, social worker",
  });
  await owner.query(
    `
      INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version
      )
      VALUES ($1, $2, $3, $4, $5, 'incident', 'submitted', $6::timestamptz, 0)
      ON CONFLICT (id) DO NOTHING
    `,
    [
      syntheticIds.incidentJamie,
      syntheticIds.tenant,
      syntheticIds.childJamie,
      syntheticIds.exampleHouse,
      syntheticIds.supportWorker,
      "2026-11-18T07:10:00.000Z",
    ],
  );
  await owner.query(`DELETE FROM notification WHERE record_id = $1`, [syntheticIds.incidentJamie]);
  await owner.query(`DELETE FROM record_version WHERE record_id = $1`, [syntheticIds.incidentJamie]);
  await owner.query(
    `
      INSERT INTO record_version (id, tenant_id, record_id, version, body, created_by)
      VALUES ($1, $2, $3, 1, $4::jsonb, $5)
    `,
    [
      syntheticIds.incidentJamieVersion,
      syntheticIds.tenant,
      syntheticIds.incidentJamie,
      incidentBody,
      syntheticIds.supportWorker,
    ],
  );
  await owner.query(
    `
      UPDATE care_record
      SET current_version = 1, status = 'submitted', updated_at = now()
      WHERE id = $1 AND status <> 'signed'
    `,
    [syntheticIds.incidentJamie],
  );
  await owner.query(
    `
      INSERT INTO notification (
        id, tenant_id, record_id, recipient, method, sent_at, acknowledged_at, notes, created_by
      )
      VALUES
        ($1, $2, $3, 'ofsted', 'portal', '2026-11-18T09:20:00.000Z', '2026-11-18T11:32:00.000Z', 'Reg 40 notification', $4),
        ($5, $2, $3, 'placing_authority', 'email', '2026-11-18T07:40:00.000Z', NULL, 'Social worker emailed', $4),
        ($6, $2, $3, 'police', 'phone', '2026-11-18T07:22:00.000Z', NULL, 'Reported under protocol', $4)
    `,
    [
      syntheticIds.incidentJamieNotifyOfsted,
      syntheticIds.tenant,
      syntheticIds.incidentJamie,
      syntheticIds.registeredManager,
      syntheticIds.incidentJamieNotifyLa,
      syntheticIds.incidentJamieNotifyPolice,
    ],
  );

  const physicalBody = JSON.stringify({
    what_happened: "Guided Avery away from the kitchen doorway after a peer argument. Held for under two minutes.",
    technique: "Guided escort",
    duration_minutes: 2,
    injuries: "None",
    debrief: "Spoke with Avery after tea. Agreed a quieter route to his room.",
  });
  await owner.query(
    `
      INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at,
        signed_at, signed_by, current_version
      )
      VALUES ($1, $2, $3, $4, $5, 'physical_intervention', 'signed', $6::timestamptz, $7::timestamptz, $5, 1)
      ON CONFLICT (id) DO NOTHING
    `,
    [
      syntheticIds.physicalAvery,
      syntheticIds.tenant,
      syntheticIds.childAvery,
      syntheticIds.exampleHouse,
      syntheticIds.shiftLead,
      "2026-11-17T19:40:00.000Z",
      "2026-11-17T21:10:00.000Z",
    ],
  );
  await owner.query(`DELETE FROM record_version WHERE record_id = $1`, [syntheticIds.physicalAvery]);
  await owner.query(
    `
      INSERT INTO record_version (id, tenant_id, record_id, version, body, created_by)
      VALUES ($1, $2, $3, 1, $4::jsonb, $5)
      ON CONFLICT DO NOTHING
    `,
    [
      syntheticIds.physicalAveryVersion,
      syntheticIds.tenant,
      syntheticIds.physicalAvery,
      physicalBody,
      syntheticIds.shiftLead,
    ],
  );

  const missingBody = JSON.stringify({
    what_happened: "Door alarm. Jamie left by the front door. Search of home and street started.",
    reported_at: "2026-11-18T07:10:00.000Z",
    risk_level: "high",
    description: "Jamie, 14, Example House.",
    last_seen_wearing: "Grey hoodie, black joggers",
    likely_places: "Corner shop, park path",
    phone: "On him",
    risk_factors: "Previous missing episodes after school",
    protocol_done: ["search", "call"],
    live_log: [
      "2026-11-18T07:10:00.000Z|Episode started",
      "2026-11-18T07:12:00.000Z|Protocol · Search the home, garden and street",
      "2026-11-18T07:14:00.000Z|Protocol · Call the young person and trusted adults",
    ],
  });
  await owner.query(
    `
      INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version
      )
      VALUES ($1, $2, $3, $4, $5, 'missing_episode', 'submitted', $6::timestamptz, 1)
      ON CONFLICT (id) DO NOTHING
    `,
    [
      syntheticIds.missingJamie,
      syntheticIds.tenant,
      syntheticIds.childJamie,
      syntheticIds.exampleHouse,
      syntheticIds.supportWorker,
      "2026-11-18T07:10:00.000Z",
    ],
  );
  await owner.query(`DELETE FROM record_version WHERE record_id = $1`, [syntheticIds.missingJamie]);
  await owner.query(
    `
      INSERT INTO record_version (id, tenant_id, record_id, version, body, created_by)
      VALUES ($1, $2, $3, 1, $4::jsonb, $5)
    `,
    [
      syntheticIds.missingJamieVersion,
      syntheticIds.tenant,
      syntheticIds.missingJamie,
      missingBody,
      syntheticIds.supportWorker,
    ],
  );
}

/** T-029. Synthetic digital MAR: given, PRN, due and error with two signatures. */
async function seedMedicationRecords(owner: Client) {
  const events: Array<{
    id: string;
    versionId: string;
    childId: string;
    authorId: string;
    occurredAt: string;
    signed: boolean;
    body: Record<string, unknown>;
  }> = [
    {
      id: syntheticIds.medAveryMorningMon,
      versionId: syntheticIds.medAveryMorningMonVersion,
      childId: syntheticIds.childAvery,
      authorId: syntheticIds.supportWorker,
      occurredAt: "2026-11-23T08:05:00.000Z",
      signed: true,
      body: {
        medication_name: "Medicine A",
        dose: "As labelled",
        outcome: "given",
        given_by: "Pat Ellison",
        second_checker: "Robin Shaw",
        scheduled_at: "2026-11-23T08:00:00.000Z",
        notes: "Taken with breakfast.",
      },
    },
    {
      id: syntheticIds.medAveryEveningMon,
      versionId: syntheticIds.medAveryEveningMonVersion,
      childId: syntheticIds.childAvery,
      authorId: syntheticIds.shiftLead,
      occurredAt: "2026-11-17T18:05:00.000Z",
      signed: true,
      body: {
        medication_name: "Medicine A",
        dose: "As labelled",
        outcome: "given",
        given_by: "Robin Shaw",
        second_checker: "Pat Ellison",
        scheduled_at: "2026-11-17T18:00:00.000Z",
      },
    },
    {
      id: syntheticIds.medAveryMorningTue,
      versionId: syntheticIds.medAveryMorningTueVersion,
      childId: syntheticIds.childAvery,
      authorId: syntheticIds.supportWorker,
      occurredAt: "2026-11-18T08:04:00.000Z",
      signed: true,
      body: {
        medication_name: "Medicine A",
        dose: "As labelled",
        outcome: "given",
        given_by: "Pat Ellison",
        second_checker: "Alex Morgan",
        scheduled_at: "2026-11-18T08:00:00.000Z",
      },
    },
    {
      id: syntheticIds.medAveryEveningTue,
      versionId: syntheticIds.medAveryEveningTueVersion,
      childId: syntheticIds.childAvery,
      authorId: syntheticIds.supportWorker,
      occurredAt: "2026-11-18T18:08:00.000Z",
      signed: true,
      body: {
        medication_name: "Medicine A",
        dose: "As labelled",
        outcome: "given",
        given_by: "Pat Ellison",
        second_checker: "Robin Shaw",
        scheduled_at: "2026-11-18T18:00:00.000Z",
      },
    },
    {
      id: syntheticIds.medAveryMorningWed,
      versionId: syntheticIds.medAveryMorningWedVersion,
      childId: syntheticIds.childAvery,
      authorId: syntheticIds.supportWorker,
      occurredAt: "2026-11-19T08:03:00.000Z",
      signed: true,
      body: {
        medication_name: "Medicine A",
        dose: "As labelled",
        outcome: "given",
        given_by: "Pat Ellison",
        second_checker: "Robin Shaw",
        scheduled_at: "2026-11-19T08:00:00.000Z",
      },
    },
    {
      id: syntheticIds.medAveryPrnWed,
      versionId: syntheticIds.medAveryPrnWedVersion,
      childId: syntheticIds.childAvery,
      authorId: syntheticIds.shiftLead,
      occurredAt: "2026-11-23T15:20:00.000Z",
      signed: true,
      body: {
        medication_name: "PRN medicine",
        dose: "As labelled",
        outcome: "prn",
        given_by: "Robin Shaw",
        second_checker: "Pat Ellison",
        is_prn: true,
        reason: "Within PRN protocol after reported headache.",
      },
    },
    {
      id: syntheticIds.medAveryDueThu,
      versionId: syntheticIds.medAveryDueThuVersion,
      childId: syntheticIds.childAvery,
      authorId: syntheticIds.supportWorker,
      occurredAt: "2026-11-23T18:00:00.000Z",
      signed: false,
      body: {
        medication_name: "Medicine A",
        dose: "As labelled",
        outcome: "given",
        given_by: "Pat Ellison",
        second_checker: "Robin Shaw",
        scheduled_at: "2026-11-23T18:00:00.000Z",
      },
    },
    {
      id: syntheticIds.medAveryError,
      versionId: syntheticIds.medAveryErrorVersion,
      childId: syntheticIds.childAvery,
      authorId: syntheticIds.registeredManager,
      occurredAt: "2026-10-02T09:15:00.000Z",
      signed: true,
      body: {
        medication_name: "Medicine B",
        dose: "As labelled",
        outcome: "error",
        given_by: "Pat Ellison",
        second_checker: "Alex Morgan",
        reason: "Wrong time recorded; no harm. Manager reviewed.",
      },
    },
    {
      id: syntheticIds.medJamieGiven,
      versionId: syntheticIds.medJamieGivenVersion,
      childId: syntheticIds.childJamie,
      authorId: syntheticIds.supportWorker,
      occurredAt: "2026-11-23T08:10:00.000Z",
      signed: true,
      body: {
        medication_name: "Medicine A",
        dose: "As labelled",
        outcome: "given",
        given_by: "Pat Ellison",
        second_checker: "Robin Shaw",
        scheduled_at: "2026-11-23T08:00:00.000Z",
        notes: "Taken with water after breakfast.",
      },
    },
  ];

  for (const event of events) {
    if (event.signed) {
      await owner.query(
        `
          INSERT INTO care_record (
            id, tenant_id, child_id, home_id, author_id, type, status, occurred_at,
            signed_at, signed_by, current_version, created_by
          )
          VALUES ($1, $2, $3, $4, $5, 'medication_event', 'signed', $6::timestamptz, $6::timestamptz, $5, 1, $5)
          ON CONFLICT (id) DO NOTHING
        `,
        [
          event.id,
          syntheticIds.tenant,
          event.childId,
          syntheticIds.exampleHouse,
          event.authorId,
          event.occurredAt,
        ],
      );
    } else {
      await owner.query(
        `
          INSERT INTO care_record (
            id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version, created_by
          )
          VALUES ($1, $2, $3, $4, $5, 'medication_event', 'submitted', $6::timestamptz, 1, $5)
          ON CONFLICT (id) DO NOTHING
        `,
        [
          event.id,
          syntheticIds.tenant,
          event.childId,
          syntheticIds.exampleHouse,
          event.authorId,
          event.occurredAt,
        ],
      );
    }
    await owner.query(`DELETE FROM record_version WHERE record_id = $1`, [event.id]);
    await owner.query(
      `
        INSERT INTO record_version (id, tenant_id, record_id, version, body, created_by)
        VALUES ($1, $2, $3, 1, $4::jsonb, $5)
      `,
      [event.versionId, syntheticIds.tenant, event.id, JSON.stringify(event.body), event.authorId],
    );
  }
}

/** T-030. Synthetic health, education, key work, family time and voice notes. */
async function seedCareNoteRecords(owner: Client) {
  const notes: Array<{
    id: string;
    versionId: string;
    childId: string;
    authorId: string;
    type: string;
    status: "submitted" | "signed";
    occurredAt: string;
    body: Record<string, unknown>;
  }> = [
    {
      id: syntheticIds.healthAvery,
      versionId: syntheticIds.healthAveryVersion,
      childId: syntheticIds.childAvery,
      authorId: syntheticIds.supportWorker,
      type: "health",
      status: "signed",
      occurredAt: "2026-11-20T16:15:00.000Z",
      body: {
        what_happened: "Optician appointment. Lenses checked. No change needed.",
        appointment_type: "Optician",
        outcome: "In date. Next review in 12 months.",
      },
    },
    {
      id: syntheticIds.educationJamie,
      versionId: syntheticIds.educationJamieVersion,
      childId: syntheticIds.childJamie,
      authorId: syntheticIds.shiftLead,
      type: "education",
      status: "signed",
      occurredAt: "2026-11-21T09:00:00.000Z",
      body: {
        what_happened: "Attended school. Mentor session after lunch about settling into Year 9.",
        setting: "Year 9 · local secondary",
        attendance: "present",
      },
    },
    {
      id: syntheticIds.keyWorkJamie,
      versionId: syntheticIds.keyWorkJamieVersion,
      childId: syntheticIds.childJamie,
      authorId: syntheticIds.supportWorker,
      type: "key_work",
      status: "submitted",
      occurredAt: "2026-11-23T17:00:00.000Z",
      body: {
        what_happened: "Talked about family and feeling heard. Missing his brother. Wants visits more often than monthly.",
        goals: "Views and wishes",
        child_words: "I want to see my brother more.",
        notes: "Will ask the social worker on Monday and tell Jamie what she says.",
      },
    },
    {
      id: syntheticIds.familyAvery,
      versionId: syntheticIds.familyAveryVersion,
      childId: syntheticIds.childAvery,
      authorId: syntheticIds.shiftLead,
      type: "family_time",
      status: "signed",
      occurredAt: "2026-11-19T19:30:00.000Z",
      body: {
        what_happened: "Supervised phone call with Nan. Avery was settled and asked about the weekend.",
        who_with: "Nan",
        location: "Example House · lounge",
        child_words: "Can we call again on Sunday?",
      },
    },
    {
      id: syntheticIds.voiceJamie,
      versionId: syntheticIds.voiceJamieVersion,
      childId: syntheticIds.childJamie,
      authorId: syntheticIds.supportWorker,
      type: "voice_of_child",
      status: "signed",
      occurredAt: "2026-11-22T18:40:00.000Z",
      body: {
        child_words: "Can we have pizza night on Fridays?",
        context: "House meeting",
      },
    },
  ];

  for (const note of notes) {
    if (note.status === "signed") {
      await owner.query(
        `
          INSERT INTO care_record (
            id, tenant_id, child_id, home_id, author_id, type, status, occurred_at,
            signed_at, signed_by, current_version, created_by
          )
          VALUES ($1, $2, $3, $4, $5, $6, 'signed', $7::timestamptz, $7::timestamptz, $5, 1, $5)
          ON CONFLICT (id) DO NOTHING
        `,
        [
          note.id,
          syntheticIds.tenant,
          note.childId,
          syntheticIds.exampleHouse,
          note.authorId,
          note.type,
          note.occurredAt,
        ],
      );
    } else {
      await owner.query(
        `
          INSERT INTO care_record (
            id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version, created_by
          )
          VALUES ($1, $2, $3, $4, $5, $6, 'submitted', $7::timestamptz, 1, $5)
          ON CONFLICT (id) DO NOTHING
        `,
        [
          note.id,
          syntheticIds.tenant,
          note.childId,
          syntheticIds.exampleHouse,
          note.authorId,
          note.type,
          note.occurredAt,
        ],
      );
    }
    await owner.query(`DELETE FROM record_version WHERE record_id = $1`, [note.id]);
    await owner.query(
      `
        INSERT INTO record_version (id, tenant_id, record_id, version, body, created_by)
        VALUES ($1, $2, $3, 1, $4::jsonb, $5)
      `,
      [note.versionId, syntheticIds.tenant, note.id, JSON.stringify(note.body), note.authorId],
    );
  }
}

async function seedSafeguardingRecords(owner: Client) {
  // T-031. FR-REC-9. Synthetic concern with named-person flags, plus one open complaint.
  const concernBody = JSON.stringify({
    what_happened:
      "Online contact from an unknown account. Jamie showed the message to staff. Account blocked and social worker told the same day.",
    category: "online",
    about: "Jamie · online contact",
    referred_to: "Social worker",
    owner: "RM",
    progress: "open",
    notes: "Follow up at the next strategy discussion.",
  });
  const complaintBody = JSON.stringify({
    what_happened: "Asked for a later wifi cut-off on school nights. Prefers 21:30.",
    complainant: "Avery",
    about: "Bedroom wifi cut-off time",
    stage: "investigating",
    kind: "complaint",
    due_at: "2026-11-28T17:00:00.000Z",
    notes: "House meeting to decide and tell Avery the outcome.",
  });

  await owner.query(
    `
      INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version, created_by
      )
      VALUES ($1, $2, $3, $4, $5, 'safeguarding_concern', 'submitted', $6::timestamptz, 1, $5)
      ON CONFLICT (id) DO NOTHING
    `,
    [
      syntheticIds.concernJamie,
      syntheticIds.tenant,
      syntheticIds.childJamie,
      syntheticIds.exampleHouse,
      syntheticIds.shiftLead,
      "2026-11-21T14:30:00.000Z",
    ],
  );
  await owner.query(`DELETE FROM notification WHERE record_id = $1`, [syntheticIds.concernJamie]);
  await owner.query(`DELETE FROM record_version WHERE record_id = $1`, [syntheticIds.concernJamie]);
  await owner.query(
    `
      INSERT INTO record_version (id, tenant_id, record_id, version, body, created_by)
      VALUES ($1, $2, $3, 1, $4::jsonb, $5)
    `,
    [
      syntheticIds.concernJamieVersion,
      syntheticIds.tenant,
      syntheticIds.concernJamie,
      concernBody,
      syntheticIds.shiftLead,
    ],
  );
  await owner.query(
    `
      INSERT INTO notification (
        id, tenant_id, record_id, recipient, method, sent_at, notes, notified_user_id, created_by
      )
      VALUES
        ($1, $2, $3, 'named_person', 'portal', '2026-11-21T14:35:00.000Z', 'Safeguarding flag', $4, $5),
        ($6, $2, $3, 'named_person', 'portal', '2026-11-21T14:35:00.000Z', 'Safeguarding flag', $7, $5)
    `,
    [
      syntheticIds.concernJamieFlagRm,
      syntheticIds.tenant,
      syntheticIds.concernJamie,
      syntheticIds.registeredManager,
      syntheticIds.shiftLead,
      syntheticIds.concernJamieFlagRi,
      syntheticIds.responsibleIndividual,
    ],
  );

  await owner.query(
    `
      INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version, created_by
      )
      VALUES ($1, $2, $3, $4, $5, 'complaint', 'submitted', $6::timestamptz, 1, $5)
      ON CONFLICT (id) DO NOTHING
    `,
    [
      syntheticIds.complaintAvery,
      syntheticIds.tenant,
      syntheticIds.childAvery,
      syntheticIds.exampleHouse,
      syntheticIds.registeredManager,
      "2026-11-22T10:00:00.000Z",
    ],
  );
  await owner.query(`DELETE FROM record_version WHERE record_id = $1`, [syntheticIds.complaintAvery]);
  await owner.query(
    `
      INSERT INTO record_version (id, tenant_id, record_id, version, body, created_by)
      VALUES ($1, $2, $3, 1, $4::jsonb, $5)
    `,
    [
      syntheticIds.complaintAveryVersion,
      syntheticIds.tenant,
      syntheticIds.complaintAvery,
      complaintBody,
      syntheticIds.registeredManager,
    ],
  );
}

async function seedShiftWorkRecords(owner: Client) {
  // T-032. FR-REC-7 / DECISION-21 / DECISION-22.
  const handoverBody = JSON.stringify({
    summary:
      "Jamie settled after tea. Avery had a calm evening and asked about the weekend call. No incidents. Medication counted.",
    risks: "Jamie · online contact still open with the social worker.",
    tasks: "Night checks as planned. Tell Avery the house meeting decision on wifi.",
    from_shift: "Late",
    to_shift: "Night",
    medication_counted: true,
    keys_handed: true,
    petty_cash: true,
    sharps_locked: false,
    door_alarm: false,
    vehicle_keys: false,
  });

  await owner.query(
    `
      INSERT INTO care_record (
        id, tenant_id, child_id, home_id, author_id, type, status, occurred_at, current_version, created_by
      )
      VALUES ($1, $2, $3, $4, $5, 'handover', 'submitted', $6::timestamptz, 1, $5)
      ON CONFLICT (id) DO NOTHING
    `,
    [
      syntheticIds.handoverExample,
      syntheticIds.tenant,
      syntheticIds.childJamie,
      syntheticIds.exampleHouse,
      syntheticIds.shiftLead,
      "2026-11-23T21:45:00.000Z",
    ],
  );
  await owner.query(`DELETE FROM record_version WHERE record_id = $1`, [syntheticIds.handoverExample]);
  await owner.query(
    `
      INSERT INTO record_version (id, tenant_id, record_id, version, body, created_by)
      VALUES ($1, $2, $3, 1, $4::jsonb, $5)
    `,
    [
      syntheticIds.handoverExampleVersion,
      syntheticIds.tenant,
      syntheticIds.handoverExample,
      handoverBody,
      syntheticIds.shiftLead,
    ],
  );

  await owner.query(`DELETE FROM staff_task WHERE id = ANY($1::uuid[])`, [
    [syntheticIds.taskReturnInterview, syntheticIds.taskViewsJamie],
  ]);
  await owner.query(
    `
      INSERT INTO staff_task (
        id, tenant_id, home_id, owner_user_id, child_id, title, source, priority, status, due_at, created_by
      ) VALUES
        ($1, $3, $4, $5, $6, 'Return-home interview', 'workflow', 'high', 'open', '2026-11-23T12:00:00.000Z', $5),
        ($2, $3, $4, $5, $7, 'Record views of the child', 'workflow', 'medium', 'open', '2026-11-24T17:00:00.000Z', $5)
    `,
    [
      syntheticIds.taskReturnInterview,
      syntheticIds.taskViewsJamie,
      syntheticIds.tenant,
      syntheticIds.exampleHouse,
      syntheticIds.registeredManager,
      syntheticIds.childJamie,
      syntheticIds.childJamie,
    ],
  );
}

async function seedWorkforceProfiles(owner: Client) {
  // T-041. FR-WF-1. Synthetic staff profiles for Example House — invented people only.
  await owner.query(`DELETE FROM supervision WHERE id = $1`, [syntheticIds.supervisionRsw]);
  await owner.query(`DELETE FROM qualification WHERE id = ANY($1::uuid[])`, [
    [syntheticIds.qualRmL5, syntheticIds.qualRswL3, syntheticIds.qualLeadL3],
  ]);
  await owner.query(`DELETE FROM staff_member WHERE id = ANY($1::uuid[])`, [
    [
      syntheticIds.staffMemberRm,
      syntheticIds.staffMemberLead,
      syntheticIds.staffMemberRsw,
      syntheticIds.staffMemberRi,
    ],
  ]);

  await owner.query(
    `
      INSERT INTO staff_member (
        id, tenant_id, user_id, role, home_ids, start_date, dbs_issue_date, dbs_update_service, created_by
      ) VALUES
        ($1, $5, $6, 'registered_manager', ARRAY[$9::uuid], '2023-03-01', '2025-06-01', true, $6),
        ($2, $5, $7, 'shift_lead', ARRAY[$9::uuid], '2024-01-15', '2025-06-01', true, $6),
        ($3, $5, $8, 'residential_support_worker', ARRAY[$9::uuid], '2025-01-06', '2025-06-01', false, $6),
        ($4, $5, $10, 'responsible_individual', ARRAY[$9::uuid, $11::uuid], '2022-09-01', '2025-06-01', true, $10)
    `,
    [
      syntheticIds.staffMemberRm,
      syntheticIds.staffMemberLead,
      syntheticIds.staffMemberRsw,
      syntheticIds.staffMemberRi,
      syntheticIds.tenant,
      syntheticIds.registeredManager,
      syntheticIds.shiftLead,
      syntheticIds.supportWorker,
      syntheticIds.exampleHouse,
      syntheticIds.responsibleIndividual,
      syntheticIds.harbourHouse,
    ],
  );

  await owner.query(
    `
      INSERT INTO qualification (
        id, tenant_id, staff_id, type, status, due_by, achieved_at, created_by
      ) VALUES
        ($1, $4, $5, 'L5', 'achieved', NULL, '2024-11-01', $8),
        ($2, $4, $6, 'L3', 'in_progress', '2026-12-15', NULL, $8),
        ($3, $4, $7, 'L3', 'achieved', NULL, '2025-08-01', $8)
    `,
    [
      syntheticIds.qualRmL5,
      syntheticIds.qualRswL3,
      syntheticIds.qualLeadL3,
      syntheticIds.tenant,
      syntheticIds.staffMemberRm,
      syntheticIds.staffMemberRsw,
      syntheticIds.staffMemberLead,
      syntheticIds.registeredManager,
    ],
  );

  // T-042. Encrypted notes via DECISION-7 tenant field keys.
  const keyRows = await owner.query<{
    wrapped_data_key: Buffer;
    wrapped_blind_key: Buffer;
    key_version: number;
  }>(
    `SELECT wrapped_data_key, wrapped_blind_key, key_version FROM tenant_data_key WHERE tenant_id = $1`,
    [syntheticIds.tenant],
  );
  const keyRow = keyRows.rows[0];
  const notesEnc = keyRow
    ? encryptUtf8(
        JSON.stringify({
          wellbeing: "Settling into the rota. Late shifts feel long after travel.",
          practice: "Key work notes are clear and quote the young person's words.",
          safeguarding: "No new concerns. Confident on the missing-from-care steps.",
          learning: "Level 3 unit due mid-December.",
          actions: "Book next supervision before 10 Dec. Shadow a LAC review.",
        }),
        openTenantKeys({
          wrappedDataKey: keyRow.wrapped_data_key,
          wrappedBlindKey: keyRow.wrapped_blind_key,
          keyVersion: keyRow.key_version,
        }).dataKey,
      )
    : null;

  await owner.query(
    `
      INSERT INTO supervision (
        id, tenant_id, staff_id, supervisor_id, held_at, next_due, notes_enc, created_by
      ) VALUES ($1, $2, $3, $4, '2026-11-19T15:00:00.000Z', '2026-12-10', $5, $6)
    `,
    [
      syntheticIds.supervisionRsw,
      syntheticIds.tenant,
      syntheticIds.staffMemberRsw,
      syntheticIds.staffMemberLead,
      notesEnc,
      syntheticIds.registeredManager,
    ],
  );
}

async function seedRotaAndLeave(owner: Client) {
  // T-043. FR-WF-1 / I5. Synthetic shifts and leave for Example House.
  await owner.query(`DELETE FROM leave_request WHERE id = ANY($1::uuid[])`, [
    [syntheticIds.leaveRswSubmitted, syntheticIds.leaveLeadApproved],
  ]);
  await owner.query(`DELETE FROM staff_shift WHERE id = ANY($1::uuid[])`, [
    [syntheticIds.shiftRswMon, syntheticIds.shiftLeadMon, syntheticIds.shiftRswTue],
  ]);

  await owner.query(
    `
      INSERT INTO staff_shift (
        id, tenant_id, home_id, staff_id, starts_at, ends_at, source, created_by
      ) VALUES
        ($1, $4, $5, $6, '2026-11-23T07:00:00.000Z', '2026-11-23T14:30:00.000Z', 'manual', $8),
        ($2, $4, $5, $7, '2026-11-23T14:00:00.000Z', '2026-11-23T22:00:00.000Z', 'manual', $8),
        ($3, $4, $5, $6, '2026-11-24T07:00:00.000Z', '2026-11-24T14:30:00.000Z', 'csv', $8)
    `,
    [
      syntheticIds.shiftRswMon,
      syntheticIds.shiftLeadMon,
      syntheticIds.shiftRswTue,
      syntheticIds.tenant,
      syntheticIds.exampleHouse,
      syntheticIds.staffMemberRsw,
      syntheticIds.staffMemberLead,
      syntheticIds.registeredManager,
    ],
  );

  await owner.query(
    `
      INSERT INTO leave_request (
        id, tenant_id, staff_id, starts_on, ends_on, status, reason, decided_at, decided_by, created_by
      ) VALUES
        ($1, $3, $4, '2026-11-28', '2026-11-28', 'submitted', 'Annual leave', NULL, NULL, $6),
        ($2, $3, $5, '2026-12-01', '2026-12-03', 'approved', 'Training day', '2026-11-20T10:00:00.000Z', $6, $6)
    `,
    [
      syntheticIds.leaveRswSubmitted,
      syntheticIds.leaveLeadApproved,
      syntheticIds.tenant,
      syntheticIds.staffMemberRsw,
      syntheticIds.staffMemberLead,
      syntheticIds.registeredManager,
    ],
  );
}
