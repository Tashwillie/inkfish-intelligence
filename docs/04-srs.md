# 04 · Software Requirements Specification (SRS)

**Scope:** MVP (go-live Feb 2027) with R2+ items marked · **Status:** Draft v0.1 · **Date:** 30 October 2026
**Sources:** 00a, 00b, 00c. Where sources differ, the MVP Specification (00b) wins for MVP scope.

Requirement IDs: `FR-<module>-<n>` functional, `NFR-<n>` non-functional. Priority: **M** must (go-live), **S** should, **C** could, **R2/R3** later release.

## 1. Purpose and scope

Inkfish Intelligence is a multi-tenant SaaS platform that records daily care in children's homes, checks it daily against the Ofsted framework, and produces evidence for managers and commissioners. MVP tenant: Inkfish Care, Compass House (1 home, up to 2 children).

**Out of MVP:** e-MAR device integration, cross-home analytics, ML prediction, AI chat over a whole group's records, council system API, connector marketplace, self-serve signup and billing, native apps, xAPI/cmi5, young person app.

## 2. Roles and access (MVP)

| Role | Scope | Key permissions |
|---|---|---|
| Residential Support Worker | Children in their home | Create records, complete courses |
| Shift Lead | Their home | Above + shift sign-off, incident review |
| Registered Manager | Their homes (1–2) | Dashboard, approvals, supervision, rota, assign training, evidence packs |
| Responsible Individual | All homes in tenant | Cross-home oversight, Reg 44 follow-up |
| Commissioner | Children placed by their authority | View approved evidence packs, send requests |
| Tenant Admin | Configuration only | Users, homes, settings, API keys, MCP allow-list; no child records by default |

- **FR-ACC-1 (M)** Access is enforced by role, home and placing authority, in PostgreSQL row-level security and again in the API.
- **FR-ACC-2 (M)** Platform super-admins have no routine access to child records; break-glass access requires tenant approval and a reason, and is logged and reviewed.
- **FR-ACC-3 (M)** MFA for every user.
- **FR-ACC-4 (R2)** Group Quality Lead, Reg 44 Visitor, Clinical partner, RCC Analyst roles.

## 3. Functional requirements

### F1 Care recording (M1)
- **FR-REC-1 (M)** Record types: daily log, incident, physical intervention, missing episode, medication administration (digital MAR incl. PRN and errors), key work, education, health, complaint, handover, voice of the child, family time and key relationships.
- **FR-REC-2 (M)** Each entry must be tagged to at least one Quality Standard before submission.
- **FR-REC-3 (M)** Structured fields plus free text per record type.
- **FR-REC-4 (M)** Drafts save offline (IndexedDB) for up to 12 hours and sync on reconnect with conflict handling.
- **FR-REC-5 (M)** Quick Log: voice dictation; AI tidies grammar and suggests tags; staff confirm.
- **FR-REC-6 (M)** Smart daily log assembles each child's day from every signed record.
- **FR-REC-7 (M)** Shift sign-off by Shift Lead.
- **FR-REC-8 (M)** Signed records are immutable; amendments create a new version with a reason. Records cannot be deleted.
- **FR-REC-9 (M)** Safeguarding flag alerts named people, not a shared inbox.
- **FR-REC-10 (M)** PDF export of records.
- **FR-REC-11 (R2)** Configurable forms per tenant; photo and document capture.
- **Acceptance:** an RSW completes a full shift's records on a tablet in under 20 minutes; no record can be edited without a version trail.

### F2 Child profile and chronology (M2)
- **FR-CHD-1 (M)** Placement details, placing authority, legal status, care plan, placement plan, risk assessments, behaviour support plan, positive relationships.
- **FR-CHD-2 (M)** Chronology builds automatically from signed records; filterable by date range and type.
- **FR-CHD-3 (M)** Sensitive child fields encrypted at column level; pseudonymous child ID used in AI prompts where possible.
- **Acceptance:** RM produces a filtered chronology for any date range in under 1 minute.

### F3 Workforce compliance (M5)
- **FR-WF-1 (M)** Staff profiles, qualifications, DBS dates, supervision schedule and notes, start and leave dates (turnover), tasks, rota, leave requests.
- **FR-WF-2 (M)** Training records fed by the LMS (F7).
- **FR-WF-3 (M)** CSV import for staff and training data with validation report.
- **FR-WF-4 (R2)** Online DBS checks through a registered umbrella body.
- **Acceptance:** every item expiring within 30 days shows on the RM dashboard.

### F4 Compliance engine (M6)
- **FR-CMP-1 (M)** Versioned, unit-tested rule packs mapped to the Children's Homes (England) Regulations 2015 and SCCIF (April 2026), plus a draft pack for Ofsted's proposed 4 evaluation areas and secure-fit criteria.
- **FR-CMP-2 (M)** Nightly run plus on-save checks; RAG per home, child and Quality Standard; history retained.
- **FR-CMP-3 (M)** Every red or amber item creates an Action with owner and due date.
- **FR-CMP-4 (M)** Overdue tracking for Reg 44, Reg 45, supervision, training, plan reviews.
- **FR-CMP-5 (M)** Notification thresholds (e.g. repeated missing episodes, restraint frequency), approved by the RM.
- **FR-CMP-6 (M)** Framework is data: QualityStandard, Framework, Criterion, EvidenceRule, RegulationRef are versioned.
- **Acceptance:** every status shows the rule, regulation reference and source records behind it.

### F5 AI assistant (M7)
- **FR-AI-1 (M)** Shift summary, daily home summary, weekly RM coaching digest, Reg 45 first draft, one-click reports for any date range with PDF export.
- **FR-AI-2 (M)** Every sentence links to source record IDs; no citation, no claim.
- **FR-AI-3 (M)** All outputs are drafts; RM approves, edits or rejects; edits captured.
- **FR-AI-4 (M)** AI reads approved/signed records only and never writes compliance status.
- **FR-AI-5 (M)** Decision log per output: prompt version, model version, inputs by reference, output, approver, changes.
- **FR-AI-6 (S)** Ask-the-records search with cited answers.
- **FR-AI-7 (M)** No grading of staff, children or homes; no diagnostic or clinical language.
- **Acceptance:** 100% of AI sentences carry citations; RM accepts 80%+ of drafts with minor edits in UAT.

### F6 Commissioner portal (M8)
- **FR-COM-1 (M)** Per-child evidence pack (outcomes, incidents, education, health, voice of the child) approved by the RM.
- **FR-COM-2 (M)** Shared only with the placing authority; request and response thread.
- **FR-COM-3 (M)** Every view audited.
- **FR-COM-4 (M)** No portal access until a data sharing agreement with that authority is signed.
- **Acceptance:** a commissioner from another authority cannot see the child, verified by automated test.

### F7 Learning / LMS (M13)
- **FR-LMS-1 (M)** Upload SCORM 1.2 and 2004 zip packages; validate manifest; store; play in browser (scorm-again runtime in a sandboxed player).
- **FR-LMS-2 (M)** Track completion, pass/fail, score, time spent and bookmark (resume).
- **FR-LMS-3 (M)** Catalogue with mandatory sets by role (safeguarding, physical intervention, medication, first aid, fire safety, data protection, induction).
- **FR-LMS-4 (M)** Assign by role, home or person; due dates; refresher intervals; email and in-app reminders.
- **FR-LMS-5 (M)** Completion writes to training matrix and issues a certificate; expiry turns compliance amber then red.
- **FR-LMS-6 (M)** Track external qualifications with evidence uploads: Level 3 Diploma (Reg 32 timescale) and Level 5 for RMs (Reg 28 timescale).
- **FR-LMS-7 (S)** Incident type can trigger refresher assignment, with RM approval.
- **FR-LMS-8 (R2)** xAPI, cmi5, learning record store, offline course download.
- **Acceptance:** a third-party SCORM 1.2 course and a SCORM 2004 course each play, resume after closing the tablet, and record completion and score to the training matrix with no manual step.

### F8 Integrations, API and MCP (M12 foundations)
- **FR-INT-1 (M)** Public REST API `/v1`, OpenAPI 3.1, OAuth 2.0 client credentials, scopes per data type, per-tenant rate limits.
- **FR-INT-2 (M)** Webhooks: HMAC-signed, retried with backoff, from a transactional outbox. Events: `record.signed`, `incident.created`, `rule.status_changed`, `evidence_pack.approved`, `staff.training_expiring`.
- **FR-INT-3 (M)** CSV import/export for staff, training, children, historic records, with validation report before write.
- **FR-INT-4 (M)** SSO for any tenant IdP via SAML or OIDC (WorkOS); Microsoft Entra ID for Inkfish staff.
- **FR-INT-5 (M)** Email and SMS notifications via transactional provider.
- **FR-INT-6 (M)** Remote MCP server (Streamable HTTP, OAuth 2.1), read-and-draft tools only, same service layer and permissions as the app; tenant can disable MCP or restrict tools; every call audited.
- **FR-INT-7 (M)** Canonical data model: no feature depends on third-party field names.

### F9 Audit
- **FR-AUD-1 (M)** Immutable audit log of every read and write of child data, including every MCP tool call; exportable for inspection.

## 4. Non-functional requirements

| ID | Area | Requirement |
|---|---|---|
| NFR-1 | Availability | 99.9% monthly; planned maintenance outside 07:00–23:00 UK |
| NFR-2 | Offline | Draft any record offline for up to 12 hours; conflict-safe sync |
| NFR-3 | Performance | Page load under 2 s on 4G; record save under 500 ms; AI summary under 30 s |
| NFR-4 | Scale (Year 5 design target) | 500 homes, 5,000 staff users, 50,000 records/day |
| NFR-5 | Recovery | RPO 15 min, RTO 4 h; restore tested quarterly |
| NFR-6 | Security | TLS 1.2+; KMS at rest; column-level encryption; MFA; RLS; secrets in AWS Secrets Manager; no production data in dev/test |
| NFR-7 | Residency | Database, files, backups and AI inference in the UK (AWS eu-west-2) |
| NFR-8 | Audit | Every read and write of child data logged and retained per retention schedule |
| NFR-9 | Accessibility | WCAG 2.2 AA; plain language; fully usable on a 10-inch tablet |
| NFR-10 | Browsers | Last 2 versions of Chrome, Edge, Safari; iPadOS and Android tablets |
| NFR-11 | Observability | Error alerting within 5 minutes; per-tenant usage metrics |
| NFR-12 | Maintainability | 80%+ test coverage on rules engine and API; every rule has a test; infrastructure as code |
| NFR-13 | AI | 100% citation coverage; UK in-region inference; zero data retention; no training on customer data |

## 5. Constraints and assumptions

- Build starts 2 November 2026; go-live mid February 2027; dates move with the confirmed first-placement date.
- Inkfish homes use Intelligence as their only care recording system.
- Team: product lead, 2 senior full-stack, 1 AI engineer, 0.5 DevOps, 0.5 designer, 0.2 RI adviser, plus 1 engineer for 10 weeks on LMS and 10 days on MCP.

## 6. Traceability

Each FR maps to: user stories (backlog), regulatory references (doc 05), test cases (doc 23). Maintain the matrix in the backlog tool; every story carries its FR ID.

## Open questions

- [ ] Digital MAR without device integration (current plan) vs full e-MAR in MVP: clinical risk review needed
- [ ] Reg 44 Visitor role in MVP?
- [ ] Offline encryption approach for shared tablets
- [ ] Confirm Level 3 / Level 5 qualification timescales against current regulations before configuring rules
