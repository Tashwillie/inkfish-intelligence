# Screen inventory

80 boards. One row per board. `ID` is stable: use it in ticket titles, branch names and PRs.

- **HTML**: `design/screens/<File>.html` is the rendered reference. Open it in a browser. Copy structure and copy text from it, not class names.
- **Screenshot**: `design/screenshots/<File>.jpg`.
- **Route** is the proposed Next.js App Router path.
- **Release** follows `docs/00b-mvp-specification.md` §2. `MVP (part)` means only the part named in the notes ships in the MVP.


## Provider and homes

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| G1 | Group overview | `GroupOverview` | `/group` | RI | MVP | F4 | Cross-home RAG and actions. Trend analytics are R2 |
| G2 | Homes | `Homes` | `/homes` | RI, RM | MVP | F4 |  |
| G3 | House dashboard | `HouseDashboard` | `/homes/[homeId]` | RM, Shift Lead | MVP | F1 F3 F4 F5 | Landing page for RM |
| G4 | Placements & referrals | `Placements` | `/placements` | RM, RI | R2 | — | In-app referral pipeline and matching are not in the MVP scope (00b §2). MVP referrals come through Zoho CRM (doc 10, I4); placement details live on the child record |

## My work

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| U1 | My shift | `MyShift` | `/shift` | RSW, Shift Lead | MVP | F1 | Landing page for RSW |
| U2 | Handover | `Handover` | `/handover` | RSW, Shift Lead | MVP | F1 F5 | Shift sign-off (FR-REC-7) and AI shift summary |
| U3 | Tasks & alerts | `Tasks` | `/tasks` | All staff | MVP | F3 F4 |  |
| U4 | Profile & security | `Profile` | `/profile` | All staff | MVP | FR-ACC-3 | MFA and sessions come from WorkOS |
| U5 | Mobile shift | `MobileShift` | `/shift (phone layout)` | RSW | MVP | F1 | Responsive layout of U1, not a separate route |
| U6 | Mobile quick log | `MobileLog` | `/logs/new (phone layout)` | RSW | MVP | F1 | Quick Log with voice (FR-REC-5) |
| U7 | Young person app | `YPApp` | `—` | Young person | R2 | — | Young person app is out of MVP (00b §2) |

## Care records

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| C1 | Young people | `YoungPeople` | `/young-people` | Staff | MVP | F2 |  |
| C2 | Young person record | `YoungPersonRecord` | `/young-people/[childId]` | Staff | MVP | F2 | Profile and chronology (FR-CHD-1, FR-CHD-2) |
| C3 | Care & placement plan | `CarePlan` | `/young-people/[childId]/plans` | RM, staff | MVP | F2 |  |
| C4 | Risk assessment | `RiskAssessment` | `/young-people/[childId]/risk` | RM, staff | MVP | F2 |  |
| C5 | Daily logs | `DailyLogs` | `/logs` | Staff | MVP | F1 |  |
| C6 | New log (AI assist) | `NewLog` | `/logs/new` | Staff | MVP | F1 F5 | Offline drafts, tag to Quality Standard, AI tidy |
| C7 | Incidents | `Incidents` | `/incidents` | Staff | MVP | F1 |  |
| C8 | Incident & Reg 40 | `IncidentDetail` | `/incidents/[recordId]` | RM, Shift Lead | MVP | F1 F5 | Reg 40 notification trail |
| C9 | Missing from care | `MissingFromCare` | `/missing` | Staff | MVP | F1 | Missing episode record type |
| C10 | Medication (MAR) | `Medication` | `/medication` | Staff | MVP | F1 | Digital MAR only, no barcode or NFC (ADR-014, needs clinical sign-off) |
| C11 | Health & education | `HealthEducation` | `/health-education` | Staff | MVP | F1 |  |
| C12 | Family time & key work | `KeyWork` | `/key-work` | Staff | MVP | F1 | Key work, family time, voice of the child |
| C13 | Safeguarding & complaints | `Safeguarding` | `/safeguarding` | RM, Shift Lead | MVP | F1 | Safeguarding flags and complaints (FR-REC-9) |

## Quality and AI

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| Q1 | Ofsted readiness | `Readiness` | `/quality` | RM, RI | MVP | F4 | RAG per home, child and standard |
| Q2 | Standard detail | `StandardDetail` | `/quality/standards/[code]` | RM, RI | MVP | F4 | Rule, regulation ref and source records for every status |
| Q3 | Actions | `Actions` | `/actions` | RM, RI | MVP | F4 |  |
| Q4 | Reg 45 review | `Reg45` | `/quality/reg45` | RM | MVP | F5 | AI first draft with citations, RM approves |
| Q5 | Reg 44 visits | `Reg44` | `/quality/reg44` | RM, RI | MVP (part) | F4 | MVP: visit tracking and recommendations as actions. Visitor sign-in role is R2 (FR-ACC-4) |
| Q6 | AI drafts inbox | `AIDrafts` | `/ai/drafts` | RM | MVP | F5 | Approval inbox |
| Q7 | Ask Inkfish AI | `AskAI` | `/ai` | Staff | MVP (should) | F5 | Ask-the-records is a "should" (FR-AI-6). Build after the drafts flow |

## Workforce and learning

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| W1 | Staff | `Staff` | `/staff` | RM | MVP | F3 |  |
| W2 | Staff profile | `StaffProfile` | `/staff/[staffId]` | RM | MVP | F3 |  |
| W3 | Rota & leave | `Rota` | `/rota` | RM | MVP | F3 | Rota and leave. No optimisation or payroll |
| W4 | Supervision | `Supervision` | `/supervision` | RM | MVP | F3 |  |
| W5 | Safer recruitment | `Recruitment` | `/recruitment` | RM | R2 | — | MVP stores DBS dates on the staff profile only. Recruitment pipeline and online DBS are R2 |
| L1 | My learning | `MyLearning` | `/learning` | All staff | MVP | F7 | Includes the SCORM player |
| L2 | Training matrix | `TrainingMatrix` | `/learning/matrix` | RM | MVP | F7 F3 |  |
| L3 | Courses & SCORM | `Courses` | `/learning/courses` | RM | MVP | F7 | SCORM 1.2 and 2004 upload |
| L4 | Policies & procedures | `Policies` | `/policies` | All staff | R2 | — | Policies with read receipts are not in the MVP feature list |

## Commissioner portal

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| K1 | Commissioner overview | `CommDashboard` | `/portal` | Commissioner | MVP | F6 | Separate shell (commissioner nav) |
| K2 | Child evidence pack | `CommChildPack` | `/portal/children/[childId]` | Commissioner | MVP | F6 | Approved packs only, every view audited |
| K3 | Referrals & requests | `CommRequests` | `/portal/requests` | Commissioner | MVP (part) | F6 | MVP: request and response thread. Sending referrals is R2 |
| K4 | Agreements & access | `CommAgreements` | `/portal/agreements` | Commissioner | MVP | F6 | Data sharing agreement gates access (FR-COM-4) |

## Evidence, reports and admin

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| A1 | Evidence packs | `EvidencePacks` | `/evidence-packs` | RM | MVP | F6 |  |
| A2 | Reports | `Reports` | `/reports` | RM, RI | MVP | F5 | One-click reports with PDF export |
| A3 | Users & roles | `Users` | `/admin/users` | Tenant Admin | MVP | FR-ACC |  |
| A4 | Integrations, API & MCP | `Integrations` | `/admin/integrations` | Tenant Admin | MVP | F8 | API clients, webhooks, MCP allow-list |
| A5 | Settings & AI | `Settings` | `/admin/settings` | Tenant Admin, RM | MVP | F4 F5 | Thresholds and AI settings |
| A6 | Audit log | `AuditLog` | `/admin/audit` | RM, RI, Tenant Admin | MVP | F9 |  |
| A7 | Data import | `DataImport` | `/admin/import` | Tenant Admin | MVP | F8 | CSV with validation report before write |
| A8 | Plan & billing | `Billing` | `/admin/billing` | Tenant Admin | Later | — | Billing is out of MVP (00b §2) |

## Platform owner

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| M1 | Platform overview | `PlatformOverview` | `/platform` | Platform owner | R2 | — | Platform console: see plan/OPEN-DECISIONS.md #4 |
| M2 | Tenants | `Tenants` | `/platform/tenants` | Platform owner | R2 | — |  |
| M3 | Tenant detail | `TenantDetail` | `/platform/tenants/[tenantId]` | Platform owner | R2 | — |  |
| M4 | Tenant onboarding | `Onboarding` | `/platform/onboarding` | Platform owner | R2 | — |  |
| M5 | Billing & plans | `PlatformBilling` | `/platform/billing` | Platform owner | Later | — |  |
| M6 | Frameworks & rules | `Frameworks` | `/platform/frameworks` | Platform owner | R2 | F4 | MVP ships framework data and rule packs through migrations and Git, with no screen |
| M7 | Health & AI quality | `PlatformHealth` | `/platform/health` | Platform owner | R2 | — |  |
| M8 | Support & break-glass | `Support` | `/platform/support` | Platform owner | R2 | FR-ACC-2 | MVP still needs a logged break-glass procedure (can be a script and runbook) |

## Public site

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| P1 | Home | `PubHome` | `/` | Public | Website | — |  |
| P2 | Product | `PubProduct` | `/product` | Public | Website | — |  |
| P3 | Inkfish AI | `PubAI` | `/ai-assistant` | Public | Website | — |  |
| P4 | For commissioners | `PubCommissioners` | `/commissioners` | Public | Website | — |  |
| P5 | Pricing | `PubPricing` | `/pricing` | Public | Website | — | Prices are working assumptions |
| P6 | Trust centre | `PubTrust` | `/trust` | Public | Website | — |  |
| P7 | About | `PubAbout` | `/about` | Public | Website | — |  |
| P8 | Book a demo | `PubContact` | `/demo` | Public | Website | — |  |
| P9 | Sign in | `PubSignIn` | `/sign-in` | All users | MVP | FR-ACC-3 | WorkOS AuthKit. Decide hosted page or this custom page |
| P10 | Account access | `PubAccess` | `/account-access` | All users | MVP | FR-ACC-3 | Invite, reset, MFA set-up |
| P11 | Legal hub | `PubLegal` | `/legal` | Public | Website | — | Copy from docs 16, 22, 25 |
| P12 | Status & error pages | `PubStatus` | `/status and error pages` | All users | MVP (part) | — | MVP: 404, 500, offline and maintenance pages |

## States and devices

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| S1 | Empty, loading & error states | `States` | `pattern` | All | MVP | — | Empty, loading and error patterns for every list and card |
| S2 | Offline & sync conflicts | `OfflineSync` | `pattern` | Staff | MVP | FR-REC-4 | Offline drafts and sync conflicts |
| S3 | Inkfish AI states | `AIStates` | `pattern` | Staff | MVP | F5 | Every state of the AI pop-up and draft block |
| S4 | Tablet · house dashboard (landscape) | `TabletHouse` | `/homes/[homeId] (tablet landscape)` | RM | MVP | — | 1024 x 768 reference |
| S5 | Tablet · new log (portrait) | `TabletLog` | `/logs/new (tablet portrait)` | RSW | MVP | — | 834 x 1194 reference |

## Shared components

| ID | Screen | File | Route | Main users | Release | Requirements | Notes |
|---|---|---|---|---|---|---|---|
| X1 | Side navigation | `Nav` | `component` | — | MVP | — | SideNav: tenant, platform and commissioner modes |
| X2 | Top bar | `TopBar` | `component` | — | MVP | — |  |
| X3 | Inkfish AI pop-up | `AIDock` | `component` | — | MVP | F5 | Inkfish AI pop-up, bottom right on every app page |

## Totals

| Release | Boards |
|---|---|
| Later | 2 |
| MVP | 54 |
| MVP (part) | 3 |
| MVP (should) | 1 |
| R2 | 11 |
| Website | 9 |
