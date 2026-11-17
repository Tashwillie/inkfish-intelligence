# Build plan

Twelve milestones, in order. Each ticket names the screens it builds and the requirements it meets. Milestones map to the four phases and gates in `docs/06-roadmap-release-plan.md`.

**Before M1:** settle the items marked "before you start" in `plan/OPEN-DECISIONS.md`.
**Dates:** doc 06 assumed a 2 November 2026 start. Re-baseline the phase dates to your real start date before sharing the plan.
**Order matters:** M2 (isolation and audit) must be finished before any child data model is built. Do not start M3 with a failing isolation suite.

| Milestone | Roadmap phase | Tickets |
|---|---|---|
| M1 Repo, tooling and design system | Phase 1 Foundations | 7 |
| M2 Identity, tenancy, access and audit | Phase 1 Foundations | 9 |
| M3 Children and care recording | Phase 2 Core build | 15 |
| M4 Workforce | Phase 2 Core build | 5 |
| M5 Learning and SCORM | Phase 2 Core build | 5 |
| M6 Compliance engine and dashboards | Phase 2 Core build | 8 |
| M7 Inkfish AI | Phase 3 AI, portal, MCP | 11 |
| M8 Evidence packs and commissioner portal | Phase 3 AI, portal, MCP | 5 |
| M9 API, webhooks, MCP and notifications | Phase 3 AI, portal, MCP | 5 |
| M10 Admin, audit and polish | Phase 4 Go-live | 4 |
| M11 Hardening and go-live | Phase 4 Go-live | 6 |
| M12 Public website (parallel track) | Any time | 2 |

## M1 · Repo, tooling and design system

**Roadmap phase:** Phase 1 Foundations
**Goal:** A running monorepo with CI, a local stack, and the shell and components every screen is built from.
**Done when:** Fresh clone runs with one command; CI is green; the component gallery matches X1 to X3 and the tokens; axe passes on the gallery.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-001 | Scaffold the monorepo: pnpm + Turborepo, apps/web (Next.js), apps/api (NestJS), packages/shared, packages/rules, services/ai (FastAPI) | — | — | docs 13 §1-3, 07 §2 |
| T-002 | Local stack with Docker Compose: PostgreSQL + pgvector, Redis, S3-compatible store, mail catcher; .env from .env.example | — | NFR-6 | docs 07 §6 |
| T-003 | CI on pull request: lint, type-check, unit tests, secret scan, dependency scan, axe | — | NFR-12 | docs 13 §5 |
| T-004 | Design tokens and Tailwind theme in apps/web; base typography; page ground; reduced-transparency fallback | — | NFR-9 | docs 27 §2 |
| T-005 | Core components with a gallery page: Button, Card, KeyFigures, StatusChip, DataTable, ListRow, Tabs, Filter, Field, ProgressBar, Notice, EmptyState, PageHeader | S1 `States` | NFR-9 | docs 27 §4 |
| T-006 | App shell: SideNav (provider, platform, commissioner modes), TopBar, AiDock (static, open and closed) | X1 `Nav`, X2 `TopBar`, X3 `AIDock` | — | docs 27 §3, §5 |
| T-007 | Chart components: sparkline, bar chart, line chart, gauge, each with a text value | G1 `GroupOverview`, G3 `HouseDashboard` | NFR-9 | docs 27 §4 |

## M2 · Identity, tenancy, access and audit

**Roadmap phase:** Phase 1 Foundations
**Goal:** People can sign in with MFA and only ever see their own tenant, homes and authority. Every access is audited.
**Done when:** Isolation suite passes for every table so far; a user from tenant B gets nothing from tenant A through web or API; audit rows exist for every read and write. Gate 1 review.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-010 | Schema and migrations: Tenant, Home, User, RoleAssignment, Authority, DataSharingAgreement, with RLS policies | — | FR-ACC-1 | docs 08 §3, 07 §4 |
| T-011 | Request context: transaction wrapper that sets app.tenant_id, app.user_id, app.role, app.home_ids, app.authority_id; non-superuser app role | — | FR-ACC-1 | docs 07 §4, ADR-003 |
| T-012 | Isolation test harness: cross-tenant and cross-authority attempts must fail; runs in CI | — | FR-ACC-1 | docs 13 §4, 23 |
| T-013 | Sign-in with WorkOS AuthKit, MFA enforced, session handling, sign-out; account access flows | P9 `PubSignIn`, P10 `PubAccess` | FR-ACC-3, FR-INT-4 | docs ADR-007, 17 |
| T-014 | Role and scope guards for the six MVP roles; landing page per role | — | FR-ACC-1 | docs 04 §2 |
| T-015 | Audit module: append-only AuditEvent, emitted by a shared interceptor; app role cannot update or delete | — | FR-AUD-1 | docs 08 §10, 17 |
| T-016 | Users and roles screen | A3 `Users` | FR-ACC-1 | docs 04 §2 |
| T-017 | Homes list and profile and security screens | G2 `Homes`, U4 `Profile` | FR-ACC-3 | docs 08 §3 |
| T-018 | Synthetic seed data: one tenant, two homes, staff in each role, two authorities | — | NFR-6 | docs 13 §3 |

## M3 · Children and care recording

**Roadmap phase:** Phase 2 Core build
**Goal:** A support worker records a whole shift on a tablet, offline if needed, and every signed record is immutable and tagged.
**Done when:** Journeys J1 and J2 pass in Playwright; signed records reject UPDATE and DELETE at the database; a shift of records takes under 20 minutes in a walkthrough.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-020 | Schema: Child, Placement, Plan, Relationship with envelope encryption for identifiers and a blind index | — | FR-CHD-1, FR-CHD-3 | docs 08 §4, ADR-006 |
| T-021 | Schema: Record, RecordVersion, RecordStandard; JSON Schema per record type; sign-off; immutability enforced in the database | — | FR-REC-1, FR-REC-3, FR-REC-8 | docs 08 §5 |
| T-022 | Framework data: QualityStandard QS1 to QS9 and regulation references as versioned seed data | — | FR-CMP-6 | docs 08 §8, 05 |
| T-023 | Young people list and young person record with automatic chronology and filters | C1 `YoungPeople`, C2 `YoungPersonRecord` | FR-CHD-1, FR-CHD-2 | docs 03 J3 |
| T-024 | Care and placement plan, risk assessment (versioned plans, review due dates) | C3 `CarePlan`, C4 `RiskAssessment` | FR-CHD-1 | docs 08 §4 |
| T-025 | Daily logs list and new log form with Quality Standard tagging before submit | C5 `DailyLogs`, C6 `NewLog` | FR-REC-1, FR-REC-2, FR-REC-6 | docs 03 J1 |
| T-026 | Offline drafts in IndexedDB (12 hours), sync status and conflict handling | S2 `OfflineSync` | FR-REC-4, NFR-2 | docs ADR-013 |
| T-027 | Incidents list, incident detail, physical intervention, Reg 40 notification trail | C7 `Incidents`, C8 `IncidentDetail` | FR-REC-1, FR-REC-9 | docs 03 J2, 05 |
| T-028 | Missing from care episodes | C9 `MissingFromCare` | FR-REC-1 | docs 05 |
| T-029 | Medication: digital MAR, PRN and errors, two signatures (behind a feature flag until clinical sign-off) | C10 `Medication` | FR-REC-1 | docs ADR-014 |
| T-030 | Health and education, key work, family time, voice of the child | C11 `HealthEducation`, C12 `KeyWork` | FR-REC-1 | docs 04 F1 |
| T-031 | Safeguarding flags to named people, complaints | C13 `Safeguarding` | FR-REC-9 | docs 17 |
| T-032 | My shift, handover with shift sign-off, tasks and alerts | U1 `MyShift`, U2 `Handover`, U3 `Tasks` | FR-REC-7 | docs 03 J1 |
| T-033 | PDF export of records | — | FR-REC-10 | docs 04 F1 |
| T-034 | Tablet and phone layouts for shift and logging | U5 `MobileShift`, U6 `MobileLog`, S4 `TabletHouse`, S5 `TabletLog` | NFR-9, NFR-10 | docs 27 §6 |

## M4 · Workforce

**Roadmap phase:** Phase 2 Core build
**Goal:** The manager sees every member of staff, what is expiring, who is on shift and whose supervision is due.
**Done when:** Every item expiring within 30 days appears on the manager view; CSV import shows a validation report before anything is written.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-040 | Schema: StaffMember, Qualification, Supervision, Shift, Task, LeaveRequest | — | FR-WF-1 | docs 08 §6 |
| T-041 | Staff list and staff profile (DBS dates, qualifications, start and leave dates) | W1 `Staff`, W2 `StaffProfile` | FR-WF-1 | docs 04 F3 |
| T-042 | Supervision schedule and notes (notes encrypted) | W4 `Supervision` | FR-WF-1 | docs 08 §6 |
| T-043 | Rota and leave requests; rota CSV import | W3 `Rota` | FR-WF-1 | docs 10 I5 |
| T-044 | CSV import for staff, training, children and historic records with validation report and confirm step | A7 `DataImport` | FR-WF-3, FR-INT-3 | docs 09 A2, 10 I3 |

## M5 · Learning and SCORM

**Roadmap phase:** Phase 2 Core build
**Goal:** Staff take SCORM courses in the browser; completion lands in the training matrix with a certificate and feeds compliance.
**Done when:** Journey J6 passes: a SCORM 1.2 and a SCORM 2004 course each play, resume after closing, and record completion and score with no manual step.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-050 | Schema: Course, Package, Assignment, Attempt, Certificate | — | FR-LMS-1 | docs 08 §7 |
| T-051 | Course catalogue and SCORM upload: validate imsmanifest.xml, store package, signed delivery | L3 `Courses` | FR-LMS-1, FR-LMS-3 | docs 07 §5, ADR-010 |
| T-052 | SCORM player on scorm-again in a sandboxed iframe; CMI data to the API; bookmark and resume | L1 `MyLearning` | FR-LMS-2 | docs ADR-010 |
| T-053 | Assignments by role, home or person; due dates, refresher intervals, reminders | L1 `MyLearning` | FR-LMS-4 | docs 04 F7 |
| T-054 | Training matrix, certificates, expiry; external qualifications (Level 3, Level 5) with evidence upload | L2 `TrainingMatrix` | FR-LMS-5, FR-LMS-6, FR-WF-2 | docs 05 |

## M6 · Compliance engine and dashboards

**Roadmap phase:** Phase 2 Core build
**Goal:** Every night, and on every save, rules turn records into red, amber, green per home, child and standard, with an action for anything not green.
**Done when:** Journey J3 passes; every status on screen shows its rule, regulation reference and source records; 100% of rules have tests. Gate 2: the RI signs off forms and the rule pack.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-060 | Schema: Framework, EvaluationArea, Criterion, CriterionStandard, EvidenceRule, RulePackVersion, RuleRun, RuleResult, Action | — | FR-CMP-6 | docs 08 §8-9 |
| T-061 | Rule pack v1 in packages/rules for the 2015 Regulations and SCCIF April 2026, with golden-fixture tests; draft pack for the proposed framework | — | FR-CMP-1 | docs 05, ADR-004, ADR-005 |
| T-062 | Rule runner: nightly BullMQ job per tenant and on-save checks; result history; create and close Actions | — | FR-CMP-2, FR-CMP-3 | docs 07 §5 |
| T-063 | Overdue tracking (Reg 44, Reg 45, supervision, training, plan reviews) and notification thresholds | A5 `Settings` | FR-CMP-4, FR-CMP-5 | docs 04 F4 |
| T-064 | Ofsted readiness and standard detail screens | Q1 `Readiness`, Q2 `StandardDetail` | FR-CMP-2 | docs 03 J3 |
| T-065 | Actions board and list | Q3 `Actions` | FR-CMP-3 | docs 04 F4 |
| T-066 | Reg 44 visits: log visits and reports, turn recommendations into actions | Q5 `Reg44` | FR-CMP-4 | docs 05 |
| T-067 | House dashboard and group overview from live data | G3 `HouseDashboard`, G1 `GroupOverview` | FR-CMP-2, FR-WF-1 | docs 27 §3 |

## M7 · Inkfish AI

**Roadmap phase:** Phase 3 AI, portal, MCP
**Goal:** AI drafts summaries and the Reg 45 review from signed records, every sentence cited, and nothing is saved until a person approves it.
**Done when:** Journey J4 passes; citation coverage is 100% on the evaluation set; no draft can reach a record without an approver. Gate 3.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-070 | AI service: FastAPI app, model gateway with bedrock (eu-west-2) and stub providers, versioned prompt files | — | FR-AI-4, NFR-13 | docs 11 §4-6, ADR-009 |
| T-071 | Retrieval: pgvector embeddings of signed records, scope filters applied before similarity search | — | FR-AI-4 | docs 11 §4 |
| T-072 | Validators: citation check, hallucinated-entity check, other-children filter, language filter | — | FR-AI-2, FR-AI-7 | docs 11 §5 |
| T-073 | AIOutput and approval flow with decision log and edit diff; AI drafts inbox | Q6 `AIDrafts` | FR-AI-3, FR-AI-5 | docs 08 §10 |
| T-074 | Quick Log: dictation, AI tidy and tag suggestions that staff confirm | C6 `NewLog`, U6 `MobileLog` | FR-REC-5 | docs 11 §3 |
| T-075 | Shift summary, daily home summary, weekly manager digest | U2 `Handover`, G3 `HouseDashboard` | FR-AI-1 | docs 11 §3 |
| T-076 | Reg 45 first draft by Quality Standard with sentence-level sources | Q4 `Reg45` | FR-AI-1 | docs 03 J4 |
| T-077 | One-click reports with PDF export | A2 `Reports` | FR-AI-1 | docs 04 F5 |
| T-078 | AI pop-up live on every page with page context, suggested prompts and all states | X3 `AIDock`, S3 `AIStates` | FR-AI-2, FR-AI-3 | docs 27 §5 |
| T-079 | Ask the records: cited answers in the AI workspace (should-have) | Q7 `AskAI` | FR-AI-6 | docs 11 §3 |
| T-07A | Evaluation set and run on every prompt or model change | — | NFR-13 | docs 11, 21 |

## M8 · Evidence packs and commissioner portal

**Roadmap phase:** Phase 3 AI, portal, MCP
**Goal:** The manager approves an evidence pack per child; the placing council sees only that, and only after a signed agreement.
**Done when:** Journey J5 passes; an automated test proves a commissioner from another authority cannot see the child; every portal view is audited.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-080 | Schema: EvidencePack, CommissionerRequest; commissioner RLS policies through Placement and Authority | — | FR-COM-1, FR-COM-2 | docs 08 §10, 07 §4 |
| T-081 | Evidence packs: build, review, approve and share | A1 `EvidencePacks` | FR-COM-1 | docs 03 J5 |
| T-082 | Data sharing agreement gate and commissioner access management | K4 `CommAgreements` | FR-COM-4 | docs 15 |
| T-083 | Commissioner overview and child evidence pack | K1 `CommDashboard`, K2 `CommChildPack` | FR-COM-2, FR-COM-3 | docs 04 F6 |
| T-084 | Request and response thread | K3 `CommRequests` | FR-COM-2 | docs 04 F6 |

## M9 · API, webhooks, MCP and notifications

**Roadmap phase:** Phase 3 AI, portal, MCP
**Goal:** Other systems and AI assistants reach the platform through the same service layer, permissions and audit trail as the app.
**Done when:** Journey J7 passes with two AI assistants; contract tests pass against OpenAPI; MCP cannot sign, approve, delete or change status.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-090 | Public REST API v1: OAuth 2.0 client credentials, scopes, cursor pagination, idempotency keys, problem+json errors, rate limits | — | FR-INT-1 | docs 09 Part A |
| T-091 | Transactional outbox and webhook dispatcher: HMAC signing, retries with backoff, the five MVP events | — | FR-INT-2 | docs 09 A3, ADR-012 |
| T-092 | MCP server inside the API: OAuth 2.1, the eight MVP tools, tenant allow-list, call audit | — | FR-INT-6 | docs 09 Part B, ADR-011 |
| T-093 | Integrations screen: API clients, webhooks, MCP settings | A4 `Integrations` | FR-INT-1, FR-INT-6 | docs 09 |
| T-094 | Email and SMS notifications through a transactional provider; no child names in messages | — | FR-INT-5 | docs 10 I8 |

## M10 · Admin, audit and polish

**Roadmap phase:** Phase 4 Go-live
**Goal:** Tenant admins configure the service and can evidence who saw what.
**Done when:** Audit log is searchable and exportable; every page has loading, empty, error and offline states; axe is clean across the app.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-100 | Settings and AI settings | A5 `Settings` | FR-CMP-5 | docs 04 |
| T-101 | Audit log viewer with export | A6 `AuditLog` | FR-AUD-1 | docs 17 |
| T-102 | Error, offline and maintenance pages; empty, loading and error states sweep | P12 `PubStatus`, S1 `States` | NFR-9 | docs 27 |
| T-103 | Break-glass procedure for platform staff: approval, reason, time limit, full logging (script and runbook, no screen) | — | FR-ACC-2 | docs 17, 24 |

## M11 · Hardening and go-live

**Roadmap phase:** Phase 4 Go-live
**Goal:** Everything on the go-live blocker list in 00b §7 is done and evidenced.
**Done when:** Pen test clear, restore tested, load test meets NFR-3, UAT passed with Compass House staff, launch checklist complete.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-110 | Terraform for dev, staging, production and backup accounts in eu-west-2; blue/green deploy; secrets in Secrets Manager | — | NFR-6, NFR-7 | docs 13 §5-7, 24 |
| T-111 | Load test with k6 (save under 500 ms p95); performance budget for the PWA | — | NFR-3 | docs 13 §4 |
| T-112 | Backup, point-in-time recovery and a rehearsed restore | — | NFR-5 | docs 24, ADR-008 |
| T-113 | Accessibility audit: axe, keyboard, screen reader, contrast on glass, on real tablets | — | NFR-9 | docs 22, 27 §7 |
| T-114 | Pen test preparation, fixes and retest; threat model review | — | NFR-6 | docs 20, 17 |
| T-115 | UAT scripts with Compass House staff; data import and spot check; hypercare | — | — | docs 23, 06 |

## M12 · Public website (parallel track)

**Roadmap phase:** Any time
**Goal:** The marketing site in the same brand, with no access to tenant data.
**Done when:** Pages match P1 to P8 and P11; legal copy reviewed; the public AI pop-up answers from published content only.

| Ticket | Work | Screens | Requirements | Read first |
|---|---|---|---|---|
| T-120 | Public layout, header and footer; home, product, Inkfish AI, commissioners, pricing, trust, about | P1 `PubHome`, P2 `PubProduct`, P3 `PubAI`, P4 `PubCommissioners`, P5 `PubPricing`, P6 `PubTrust`, P7 `PubAbout` | — | docs 27 |
| T-121 | Book a demo form (to Zoho CRM) and legal hub | P8 `PubContact`, P11 `PubLegal` | — | docs 16, 22, 25 |

## Not in the MVP

Designed, so the product has a clear direction, but not built now.

| ID | Screen | Release | Why |
|---|---|---|---|
| G4 | Placements & referrals | R2 | In-app referral pipeline and matching are not in the MVP scope (00b §2). MVP referrals come through Zoho CRM (doc 10, I4); placement details live on the child record |
| U7 | Young person app | R2 | Young person app is out of MVP (00b §2) |
| W5 | Safer recruitment | R2 | MVP stores DBS dates on the staff profile only. Recruitment pipeline and online DBS are R2 |
| L4 | Policies & procedures | R2 | Policies with read receipts are not in the MVP feature list |
| A8 | Plan & billing | Later | Billing is out of MVP (00b §2) |
| M1 | Platform overview | R2 | Platform console: see plan/OPEN-DECISIONS.md #4 |
| M2 | Tenants | R2 |  |
| M3 | Tenant detail | R2 |  |
| M4 | Tenant onboarding | R2 |  |
| M5 | Billing & plans | Later |  |
| M6 | Frameworks & rules | R2 | MVP ships framework data and rule packs through migrations and Git, with no screen |
| M7 | Health & AI quality | R2 |  |
| M8 | Support & break-glass | R2 | MVP still needs a logged break-glass procedure (can be a script and runbook) |
