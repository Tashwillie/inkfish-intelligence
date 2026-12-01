# 08 · Data Model and ERD

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sources:** 00a §7, 00c §6

## 1. Principles

- **Two halves:** care data (append-only once signed) and framework data (versioned whenever Ofsted or regulations change). The compliance engine joins them daily.
- **Tag once:** every record is tagged to Quality Standards; mappings from standards to framework criteria live in framework data.
- **Tenant everywhere:** `tenant_id` on every row; RLS enforces it.
- **No hard deletes** for care records; amendments create versions with reasons.
- **Canonical model:** connectors map into these entities; no vendor field names.
- Common columns on every table: `id (uuid)`, `tenant_id`, `created_at`, `created_by`, `updated_at` where mutable.

## 2. ERD (logical)

```mermaid
erDiagram
  TENANT ||--o{ HOME : has
  TENANT ||--o{ USER : has
  HOME ||--o{ CHILD : houses
  CHILD ||--o{ PLACEMENT : has
  PLACEMENT }o--|| AUTHORITY : "placed by"
  CHILD ||--o{ RECORD : about
  HOME ||--o{ RECORD : in
  USER ||--o{ RECORD : authors
  RECORD ||--o{ RECORD_VERSION : versions
  RECORD }o--o{ QUALITY_STANDARD : tagged
  FRAMEWORK ||--o{ CRITERION : contains
  CRITERION }o--o{ QUALITY_STANDARD : maps
  CRITERION ||--o{ EVIDENCE_RULE : evidenced_by
  EVIDENCE_RULE ||--o{ RULE_RESULT : produces
  RULE_RESULT ||--o{ ACTION : creates
  HOME ||--o{ STAFF_MEMBER : employs
  STAFF_MEMBER ||--o{ SUPERVISION : has
  STAFF_MEMBER ||--o{ ASSIGNMENT : assigned
  COURSE ||--o{ PACKAGE : versions
  COURSE ||--o{ ASSIGNMENT : assigned
  ASSIGNMENT ||--o{ ATTEMPT : has
  ATTEMPT ||--o| CERTIFICATE : issues
  AI_OUTPUT }o--o{ RECORD : cites
  CHILD ||--o{ EVIDENCE_PACK : has
  EVIDENCE_PACK }o--|| AUTHORITY : "shared with"
  AUTHORITY ||--o{ USER : "commissioner users"
```

## 3. Organisation and access

| Entity | Key fields | Notes |
|---|---|---|
| Tenant | name, plan, region, settings, kms_key_arn | Provider organisation; Inkfish Care = tenant 1 |
| Group, Cluster (R2) | name, parent | Hierarchy: Tenant → Group → Cluster → Home |
| Home | name, ofsted_urn, cluster_id, capacity, rm_user_id, statement_of_purpose_doc | Max 2 children per Inkfish home |
| User | email, name, status, idp_subject, mfa_enrolled | Identity from WorkOS |
| RoleAssignment | user_id, role, scope_type (tenant/home/authority), scope_id, valid_from, valid_to | Time-boxed roles (e.g. Reg 44 visitor) |
| Authority | name, la_code | Placing local authority |
| DataSharingAgreement | authority_id, tenant_id, signed_at, expires_at, document | Gate for portal access |

## 4. Child and placement

| Entity | Key fields | Notes |
|---|---|---|
| Child | home_id, pseudonymous_id, legal_name (enc), preferred_name (enc), dob (enc), legal_status, admitted_at, left_at | Column-level encryption on identifiers |
| Placement | child_id, authority_id, start, end, fee_band, social_worker_contact | Drives commissioner scope |
| Plan | child_id, type (care, placement, risk, behaviour support, missing protocol), version, review_due, document | Versioned |
| Relationship | child_id, person_name (enc), relationship, contact_plan | Enduring relationships |

## 5. Care records

| Entity | Key fields | Notes |
|---|---|---|
| Record (base) | type, child_id, home_id, author_id, occurred_at, signed_at, signed_by, status (draft/submitted/signed), current_version, standards[] | Append-only after sign |
| RecordVersion | record_id, version, body (jsonb, typed per subtype), reason, created_by | Every amendment |
| Subtypes (schema per `type`) | DailyLog, Incident, PhysicalIntervention, MissingEpisode, MedicationEvent, KeyWork, Education, Health, Complaint, Handover, VoiceOfChild, FamilyTime | JSON Schema per type, validated in API |
| RecordStandard | record_id, quality_standard_id | Tagging join |
| SafeguardingAlert | record_id, notified_users[], acknowledged_at | Named people |
| Notification | record_id, recipient (Ofsted/LA/police/other), sent_at, method | Reg 40 trail |

## 6. Workforce

| Entity | Key fields |
|---|---|
| StaffMember | user_id, home_ids[], role, start_date, leave_date, dbs_issue_date, dbs_update_service (DECISION-11: no certificate number; DECISION-25: `home_ids`) |
| Qualification | staff_id, type (L3, L5, other), status, due_by, achieved_at, evidence_file |
| Supervision | staff_id, supervisor_id, held_at, next_due, notes_enc |
| Shift (`staff_shift`) | home_id, staff_id, starts_at, ends_at, source (csv/integration/manual) |
| Task (`staff_task`) | owner_user_id, home_id, due_at, status (DECISION-22) |
| LeaveRequest | staff_id, starts_on, ends_on, status, reason |
| DataImport | type (staff/training/children/historic_records), status, report jsonb, staged_rows jsonb; nothing live until confirmed (FR-INT-3) |

## 7. Learning

| Entity | Key fields |
|---|---|
| Course | title, category (safeguarding/…/induction/other), mandatory_for_roles[], refresher_months, provider, status |
| CoursePackage | course_id, scorm_version (1.2/2004), manifest (jsonb), s3_prefix, validated_at |
| CourseAssignment | course_id, assignee_type (user/role/home) + one of assignee_user_id / assignee_role / assignee_home_id, due_at, assigned_by, reason |
| CourseAttempt | assignment_id, package_id, user_id, cmi_data (jsonb), completion_status, success_status, score, total_time, bookmark, started_at, completed_at |
| Certificate | attempt_id (unique), issued_at, expires_at, file_key. Issued when an attempt is completed and not failed. `expires_at` is `completed_at` plus the course refresher. Amber within 30 days, then red (FR-LMS-5) |
| QualificationTimescale | qualification_type (L3, L5), within_months, regulation_code, title, verified. DECISION-13: 24 and 36 months, `verified = false` until legal review. Editable months; the API does not set verified |

## 8. Framework data (versioned)

| Entity | Key fields |
|---|---|
| Framework | code (e.g. SCCIF-CH-2026-04, SCCIF-2027-DRAFT, QS-2015), version, status, effective_from |
| QualityStandard | code (QS1–QS9), title, regulation_ref, framework_version |
| EvaluationArea | framework_id, code, title |
| Criterion | area_id, statement, grade_level (expected/strong/exceptional) |
| CriterionStandard | criterion_id, quality_standard_id |
| EvidenceRule | criterion_id, rule_code, record_types[], conditions (jsonb), thresholds, scope (home/child) |
| RegulationRef | code, title, url |

## 9. Compliance

| Entity | Key fields | Notes |
|---|---|---|
| RulePackVersion | pack_id, version, git_sha, approved_by, approved_at | Readable by the tenant. Only the responsible individual or tenant admin can write it |
| RuleRun | pack_version_id, started_at, finished_at, trigger (nightly/on_save) | Hidden from commissioners |
| RuleResult | run_id, rule_code, regulation_reference, scope_type (home/child), scope_id, home_id, status (red/amber/green), evidence_record_ids[], explanation | Append-only. `home_id` is stored so row-level security does not join the child table. A home scope must use that home as `scope_id` |
| Action (`compliance_action`) | home_id, source (rule_result/record/reg44), source_id, owner_id, due_at, status (open/closed), closed_at, closed_evidence | No hard delete. The owner can see their own row |

## 10. AI, evidence, integration, audit

| Entity | Key fields |
|---|---|
| AIOutput | type, prompt_version, model_id, input_refs[], output, cited_record_ids[], status (draft/approved/rejected/published), approver_id, approved_at, edit_diff |
| EvidencePack | child_id, period_start, period_end, contents (jsonb refs), status (draft/approved), approved_by, approved_at, shared_with_authority_id | A commissioner sees a row only when it is approved, shared with their authority, and `inkfish_can_see_child` is true |
| CommissionerRequest | evidence_pack_id, authority_id, author_id, message, status (open/answered) | Visible only when the pack is visible |
| ApiClient | name, client_id, scopes[], tenant_id, created_by |
| WebhookSubscription | url, events[], secret_ref, active |
| OutboxEvent | type, payload, status, attempts, next_attempt_at |
| ExternalRef | entity_type, entity_id, system, external_id, last_sync_at |
| AuditEvent | actor_id, actor_type (user/api/mcp/system), client_id, action, object_type, object_id, ip, at, request_id | Append-only; DB role cannot UPDATE/DELETE |

## 11. Retention and deletion

Retention per record class follows doc 19. Erasure requests are assessed against statutory retention; legal hold flag on Child and Home blocks any purge.

## Open questions

- [ ] Encryption approach for searchable fields (blind index vs decrypt in app)
- [ ] JSON Schemas per record subtype to be co-designed with the RI in Phase 1
- [ ] DBS: store certificate number at all, or only issue date and update-service status (minimise)
