# Inkfish Intelligence — PRD & Architecture

2026-10-29 · @Inkfish · Draft v0.1

## 1. Overview

Inkfish Intelligence is a multi-tenant SaaS platform that records daily care in children's homes, checks it against the Ofsted framework every day, and turns it into evidence for managers and commissioners. MVP goes live with Compass House in early 2027; it is built in-house on a custom stack with an API-first integration layer so it can sit alongside existing care, HR and finance systems.

**Problem.** Homes are judged on a 2-day inspection, while quality problems build up daily in logs nobody reads together. Managers lack a single view of compliance; commissioners get monthly PDFs, not evidence.

**Product promise (from the October 2026 investor deck).**
- Every home measured daily against the Ofsted framework
- Risks flagged before they become incidents
- Live, per-child quality evidence shared free with council partners
- AI that coaches managers, not just records
- Proven in Inkfish homes, then sold to the wider market

**Scope boundary.** Intelligence is a separate company and raise; Inkfish Care is tenant number one under licence. The platform is the system of record for care recording in Inkfish homes, and an analytics and evidence layer over third-party recording systems for external customers.

## 2. Goals, non-goals and success metrics

The MVP succeeds if Compass House runs entirely on Intelligence from first placement and the Registered Manager can evidence every Quality Standard without building a spreadsheet.

**Goals**
- One place to record daily care, tagged to the 9 Quality Standards at the point of entry.
- A daily compliance picture per home and per child, generated automatically.
- Manager coaching and Reg 45 drafting that cuts admin time, with every AI statement traceable to source records.
- A commissioner view that shows approved evidence per child, scoped to the placing authority.
- An architecture that onboards an external provider or connects to another care system without a rebuild.

**Non-goals for MVP**
- Machine-learning incident prediction (not enough data until there are many homes)
- Payroll, finance or rota optimisation (integrate, don't build)
- Predicting Ofsted grades
- Unfiltered live data feeds to councils
- Native mobile apps (PWA first)

**Success metrics**

| Metric | Target | Measured |
|---|---|---|
| Daily logs completed on platform | 100% of shifts | Weekly |
| Compliance items overdue | 0 red items older than 7 days | Daily |
| RM time on Reg 45 report | Under 2 hours per cycle | Per cycle |
| AI summaries accepted without major edit | 80%+ | Monthly |
| AI statements with a source citation | 100% | Every output |
| Commissioner evidence pack turnaround | Under 1 working day | Per request |
| Platform availability | 99.9% monthly | Monthly |

## 3. Users and roles

Seven roles, each with a different scope of data; access is role- and home-based, and commissioners see only children placed by their own authority.

| Role | Main jobs | Data scope | Device |
|---|---|---|---|
| Residential Support Worker | Daily logs, incidents, medication, key work, handovers | Children in their home, current shift | Tablet / phone (PWA) |
| Senior RSW / Shift Lead | Above plus shift sign-off, incident review | Their home | Tablet / laptop |
| Registered Manager | Compliance dashboard, approvals, supervision, Reg 45, coaching digest | Their homes (2 per RM) | Laptop |
| Responsible Individual | Cross-home oversight, trend review, Reg 44 follow-up | All homes in their tenant | Laptop |
| Reg 44 Independent Visitor | Read access, submit monthly visit report | Assigned home, time-boxed | Laptop |
| Commissioner / Social Worker | View approved evidence packs, request updates | Children placed by their LA only | Laptop |
| Tenant Admin / Inkfish Ops | Users, homes, settings, integrations | Tenant config, no child data by default | Laptop |

Platform super-admin (Intelligence staff) has no routine access to child records; break-glass access is logged and requires tenant approval.

## 4. Functional requirements

Eight modules; MVP delivers the first six in enough depth to run Compass House, and Phase 2 adds cross-home intelligence and external-customer features.

| Module | Key requirements | Release |
|---|---|---|
| M1 Care recording | Daily logs per child per shift; incidents; physical interventions; missing episodes; medication (MAR) with PRN and errors; key work sessions; education attendance; health appointments; complaints; handovers. Structured fields + free text; every entry tagged to Quality Standard(s); offline drafts sync on reconnect; shift sign-off; immutable once signed, amendments versioned | MVP |
| M2 Child profile | Placement details, placing authority, care plan, placement plan, risk assessments, behaviour support plan, positive relationships, chronology auto-built from records | MVP |
| M3 Workforce compliance | Staff records, DBS dates, training matrix and expiry, supervision schedule and notes, rota import | MVP (rota via integration) |
| M4 Compliance engine | Versioned rule packs mapped to regulations; daily RAG per home, per child, per standard; overdue tasks (Reg 44, Reg 45, supervision, training, plan reviews); notification thresholds (e.g. repeated missing episodes, restraint frequency); actions with owner and due date | MVP |
| M5 AI assistant | Shift and daily summaries; weekly RM coaching digest; Reg 45 draft; chronology narrative; natural-language search over records with citations | MVP (summaries, digest, Reg 45) |
| M6 Commissioner portal | Per-child evidence pack (outcomes, incidents, education, health, voice of the child) approved by RM; request/response thread; audit of every view | MVP |
| M7 Group intelligence | Cross-home trends, cluster benchmarking, early-warning patterns, RI dashboard | Phase 2 |
| M8 Platform and tenancy | Tenant onboarding, configurable forms, white-label, billing, external-system connectors marketplace | Phase 2 (tenancy model built in MVP) |

**Voice of the child.** M1 and M6 include a child-friendly input (wishes and feelings, simple feedback) captured with staff support; this is core Ofsted evidence, not a nice-to-have.

## 5. AI layer

The AI layer explains and drafts; the rules engine decides compliance status. No AI output reaches a commissioner or a child's permanent record without human approval.

**Two engines, clear split**
- **Rules engine (deterministic).** Owns every RAG status, due date and threshold. Rules are code, versioned, testable and mapped to a regulation reference. Auditors can see exactly why something is red.
- **LLM services (assistive).** Summarise, draft, search, coach. Read from approved records only; never write status.

**MVP AI features**
- Shift summary and daily home summary
- Weekly RM coaching digest: patterns noticed, gaps against standards, suggested reflective questions for supervision
- Reg 45 review first draft, structured by Quality Standard
- Ask-the-records search with cited answers

**Guardrails**
- Retrieval-grounded only: answers built from retrieved records, each claim linked to source record IDs; no citation, no claim
- Draft status by default; RM approves, edits or rejects; edits captured for evaluation
- No grading of staff, children or homes; no diagnostic or clinical language generation
- PII minimisation in prompts: pseudonymised child IDs where the task allows
- Model provider with UK/EU processing, zero data retention and no training on customer data
- Prompt injection defence: record text treated as data, never instructions; output filters for names of other children
- Full log of prompt version, model version, inputs (by reference) and output for every call

**Evaluation**
- Golden test set of synthetic care records with expected summaries and red-flag cases
- Automated checks: citation coverage, hallucinated-entity detection, tone
- Monthly human review sample by RI or RM; results tracked against the 80% acceptance target
- Aligned to ISO 42001 controls: AI impact assessment, risk register, model change process

## 6. System architecture

A TypeScript modular monolith on AWS London, with a separate Python AI service and an event-driven integration layer. One deployable core keeps a small team fast; module boundaries let pieces split out later without a rewrite.

Every user and partner system enters through one edge; the core writes to Postgres and the event bus, and the bus feeds connected systems through the integration hub.

**Recommended stack**

| Layer | Choice | Why |
|---|---|---|
| Web and staff app | Next.js (React, TypeScript) as a PWA, Tailwind, offline drafts via IndexedDB | One codebase for tablet and desktop; works on patchy home Wi-Fi |
| Core API | NestJS (TypeScript), REST + OpenAPI 3.1 | Strong module structure; the OpenAPI spec doubles as the public integration contract |
| AI service | Python FastAPI; LLM via AWS Bedrock (UK/EU region); pgvector for retrieval | Python has the best AI tooling; Bedrock keeps data in AWS under existing controls |
| Rules engine | TypeScript rule packs, versioned in Git, unit-tested | Deterministic, auditable, explainable |
| Database | PostgreSQL (Amazon RDS) with row-level security per tenant; pgvector | Mature, relational fits care data, RLS enforces isolation in the database itself |
| Files | Amazon S3, KMS-encrypted, per-tenant prefixes | Documents, photos, signed PDFs |
| Events and jobs | Transactional outbox → Amazon EventBridge / SQS; BullMQ on Redis for scheduled jobs | Reliable webhooks and nightly compliance runs |
| Identity | Microsoft Entra ID SSO for Inkfish staff; OIDC broker (Keycloak or WorkOS) for other tenants and commissioners; MFA everywhere | Fits Inkfish's M365 estate; councils can federate their own identity |
| Hosting | AWS eu-west-2 (London), ECS Fargate, Terraform, GitHub Actions CI/CD | UK residency, infrastructure as code, no servers to patch |
| Observability | OpenTelemetry, CloudWatch, Sentry; immutable audit store | Debugging plus a tamper-evident audit trail |
| Analytics (Phase 2) | Read replica → dbt → warehouse for group intelligence | Keeps heavy queries off the live database |

**Multi-tenancy.** Shared database, shared schema, tenant_id on every row, enforced by Postgres row-level security and checked again in the API. A large customer can be moved to a dedicated database later without code changes. Per-tenant encryption keys for files.

## 7. Data model

Every care record is a typed entry linked to a child, a home, an author and one or more Quality Standards; that tagging is what makes daily inspection possible.

| Entity | Key fields | Notes |
|---|---|---|
| Tenant | name, plan, region, settings | Provider organisation (Inkfish Care = tenant 1) |
| Home | tenant, Ofsted URN, cluster, capacity, RM | Max 2 children per Inkfish home |
| Child | home, placing LA, legal status, dates, pseudonymous ID | Sensitive fields encrypted at column level |
| Placement | child, LA, start/end, fee band, plans | Drives commissioner access scope |
| Record (base) | type, child, home, author, occurred_at, signed_at, version, standards[] | Append-only; amendments create new versions |
| Record subtypes | DailyLog, Incident, PhysicalIntervention, MissingEpisode, MedicationEvent, KeyWork, Education, Health, Complaint, VoiceOfChild | Typed schemas, shared base |
| QualityStandard | code, title, regulation ref, framework version | The 9 standards, versioned when the framework changes |
| Rule / RuleResult | rule pack version, scope, status, evidence record IDs, run date | Daily RAG history, fully explainable |
| Action | source rule or record, owner, due, status | Closes the loop on every red item |
| StaffMember | home(s), role, DBS, training[], supervisions[] | Synced from HR system where available |
| AIOutput | type, prompt version, model, cited record IDs, status, approver | Draft → approved → published |
| EvidencePack | child, period, contents, approved_by, shared_with | What commissioners see |
| AuditEvent | actor, action, object, timestamp, IP | Immutable, every read of child data included |
| ExternalRef | entity, system, external ID, last sync | Maps records to other systems for integration |

## 8. Integration layer

Integration is a first-class module: a public API, outbound webhooks and a connector framework, so Intelligence can be the system of record in Inkfish homes and an overlay on other providers' systems.

**Four integration patterns**
- **Public REST API.** Versioned (/v1), OpenAPI 3.1 spec, OAuth 2.0 client credentials, scoped tokens per tenant and per data type, rate-limited.
- **Outbound webhooks.** Signed (HMAC), retried with backoff, driven by the outbox so no event is lost: record.signed, incident.created, rule.status_changed, evidence_pack.approved, staff.training_expiring.
- **Connector framework.** Each external system is a connector with a standard interface (auth, pull, push, map, health check) and a field-mapping config per tenant. Sync state lives in ExternalRef.
- **Bulk and legacy.** CSV/SFTP import and export with validation reports, for care systems without APIs and for tenant onboarding.

For low-volume internal flows, Make.com can consume the API and webhooks, which avoids custom connector work while volume is small.

**Integration targets**

| System | Direction | Purpose | Release |
|---|---|---|---|
| Microsoft 365 / Entra ID | In | Staff SSO, groups → roles | MVP |
| Microsoft 365 (Outlook, Teams) | Out | Notifications, RM digest delivery | MVP |
| Zoho People / Teamtailor | In | Staff records, start dates, DBS, onboarding data | MVP |
| Zoho CRM | Both | Referrals and placements from the commissioner referral pipeline | MVP |
| Rota / timesheet tool | In | Who was on shift, for record attribution and staffing ratios | MVP (CSV), Phase 2 (API) |
| Training / LMS provider | In | Training completion and expiry | MVP (CSV) |
| Accounting (Xero / Zoho Books) | Out | Placement fees, invoicing data | Phase 2 |
| Third-party care recording systems | In | Pull records for external tenants who keep their recording tool | Phase 2 |
| Council systems | Out | Evidence packs via portal; secure email or API where a council requests it | MVP portal, Phase 2 API |
| E-signature (Zoho Sign) | Both | Signed plans and agreements | Phase 2 |

**Canonical model rule.** All connectors map to the Intelligence data model; nothing downstream depends on any vendor's field names.

## 9. Security, compliance and data protection

This platform holds special category data about looked-after children, so security and data protection are product features that councils and investors will test in diligence.

**Certifications and assurance**
- Cyber Essentials Plus before go-live
- NHS Data Security and Protection Toolkit (DSPT) submission, which councils commonly require
- ISO 27001 and ISO 42001 management systems for the Intelligence company, scoped to the platform
- Independent penetration test before go-live, then annually and after major releases

**Data protection**
- Intelligence is processor for each tenant; Inkfish Care is controller for its children's data
- DPIA for the platform, plus a separate AI-specific impact assessment
- Data sharing agreement with each placing authority before portal access
- UK data residency for storage, processing and AI inference
- Retention schedule aligned to children's records requirements, with legal hold
- Subject access and erasure workflows, with care-record retention exceptions handled

**Technical controls**
- Encryption in transit (TLS 1.2+) and at rest (KMS); column-level encryption for sensitive child fields
- Row-level security per tenant; least-privilege roles; MFA for all users
- Immutable audit log of every read and write of child data, exportable for inspection
- Secrets in AWS Secrets Manager; no production data in dev or test environments
- Automated dependency and container scanning in CI
- Backups: point-in-time recovery, cross-region encrypted copies kept within the UK where possible

**Safeguarding by design**
- Records cannot be deleted, only amended with reasons
- Alerts for safeguarding thresholds go to named people, not a shared inbox
- Break-glass access requires a reason and triggers review

## 10. Non-functional requirements

Homes run 24/7, so availability and offline tolerance matter more than raw scale in year one.

| Area | Requirement |
|---|---|
| Availability | 99.9% monthly; planned maintenance outside 07:00 to 23:00 UK |
| Offline | Staff can draft any record offline for up to 12 hours; sync with conflict handling |
| Performance | Page loads under 2 s on 4G; record save under 500 ms; AI summary under 30 s |
| Scale (Year 5) | 32 Inkfish homes plus external tenants; design for 500 homes and 50,000 records a day |
| Recovery | RPO 15 minutes, RTO 4 hours; restore tested quarterly |
| Audit | Every read and write of child data logged and retained per retention schedule |
| Accessibility | WCAG 2.2 AA; plain-language UI; fully usable on a 10-inch tablet |
| Browser support | Last 2 versions of Chrome, Edge, Safari; iPadOS and Android tablets |
| Observability | Error alerting within 5 minutes; per-tenant usage metrics |
| Maintainability | 80%+ test coverage on rules engine and API; every rule has a test; infra as code |

## 11. Delivery plan

Four phases over roughly 14 weeks take the MVP from foundations to a pen-tested go-live before Compass House's first placement; Phase 2 starts once 6 homes are live.

No phase starts until the gate before it passes; dates assume a 2 November start and move with Compass House's confirmed placement date.

**MVP team**

| Role | FTE | Focus |
|---|---|---|
| Chief Digital Officer / Product Lead (Tash) | 1 | Product, architecture, compliance mapping |
| Senior full-stack engineer (TypeScript) | 2 | Core API, PWA, rules engine |
| AI / Python engineer | 1 | AI service, retrieval, evaluation |
| DevOps / security engineer | 0.5 | AWS, Terraform, CI/CD, Cyber Essentials Plus |
| UX designer | 0.5 | Staff app and RM dashboard, tested with care staff |
| Care practice SME (Inkfish RI) | 0.2 | Form design, rule validation, acceptance testing |

**Phase 2 (from about 6 homes):** group intelligence and early warning, third-party care system connectors, external tenant onboarding, accounting integration, council API.

## 12. Risks, open decisions and assumptions

The biggest risk is timeline: the MVP must be live and safe before the first child arrives, so scope is cut before quality is.

**Risks**

| Risk | Impact | Mitigation |
|---|---|---|
| MVP not ready for first placement | High | Fixed scope; fallback is paper-plus-upload for any module not ready, imported later |
| Funding for the separate Intelligence raise lands late | High | Phase the team; start with core engineers; Inkfish Care licence fee as bridge |
| AI output wrong in a child's record | High | Draft-only, citations required, human approval, evaluation set |
| Ofsted framework changes during build | Medium | Standards and rules versioned as data, not hard-coded |
| Staff adoption on shift | Medium | Co-design forms with RSWs; tablet-first; training before go-live |
| Councils refuse portal access without DSPT or agreements | Medium | Start DSPT and data sharing agreements in Phase 0 |
| Too little data for useful trends | Low (expected) | Rules-based early warning first; ML only at group scale |

**Open decisions**
- Confirm Compass House first-placement date (sets go-live)
- Confirm current Ofsted inspection framework version to map rules against
- Build vs buy for e-MAR (medication) given its clinical risk
- OIDC broker choice: Keycloak (self-hosted) vs WorkOS (managed)
- Bedrock model and UK/EU region availability, or alternative provider with UK residency
- Commissioner portal scope agreed with Dudley commissioners
- Licence terms and fee between Intelligence and Inkfish Care

**Assumptions**
- Inkfish homes use Intelligence as their only care recording system
- Build starts early November 2026 with the MVP team in place
- The deck's "no provider offers this today" claim is checked against the market before external sales
- 1 to 2 children per home and 6 homes by end of 2027, per the investor deck
