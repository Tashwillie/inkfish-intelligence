# Inkfish Intelligence — MVP Specification

2026-10-29 · @Inkfish

## 1. MVP goal

Ship a secure, multi-tenant care recording and daily compliance platform that runs Compass House from its first placement in early 2027, built from scratch on a new stack.

The MVP proves three things:
- Staff can record all daily care in one app, tagged to the 9 Quality Standards as they write.
- The Registered Manager sees a daily compliance picture without building it by hand.
- AI drafts summaries and Reg 45 evidence that managers trust, because every line cites its source records.

**Target go-live:** mid February 2027, ahead of first placement (date to confirm).

**First tenant:** Inkfish Care, Compass House (1 home, up to 2 children). The architecture is multi-tenant from day one so later homes and external providers need configuration, not code.

### What the research changes

| Finding | What it means for the MVP |
|---|---|
| Ofsted updated the SCCIF children's homes guidance on 1 April 2026 and consulted (7 July to 28 September 2026) on a new model: a 5-point scale (exceptional, strong standard, expected standard, needs attention, urgent improvement), "secure fit" grading, separate grades per area, and a new evaluation area on children's enduring relationships. Changes phase in from spring 2027 to spring 2028. ([Ofsted consultation](https://www.gov.uk/government/consultations/improving-the-way-ofsted-inspects-childrens-social-care/improving-the-way-ofsted-inspects-childrens-social-care-consultation-document)) | Framework is stored as versioned data. MVP ships the April 2026 SCCIF plus a draft of the proposed 4 evaluation areas, so homes can switch when Ofsted confirms. Secure fit means every criterion must be evidenced, which suits a rules engine. |
| Proposed Ofsted report cards may publish data such as staff qualifications, length of stay, staff turnover and distance from home. | MVP captures these fields from day one. |
| Ofsted does not evaluate AI tools; it judges the provider's decisions and their impact on children. ([Ofsted on AI](https://www.gov.uk/government/publications/ofsteds-approach-to-ai/how-ofsted-looks-at-ai-during-inspection-and-regulation)) | Every AI output records who approved it and why, so managers can show their decision-making to inspectors. |
| Clearcare is used by over half of UK children's homes; CareClarity already sells AI document review mapped to SCCIF; Elyndra raised £1.1m for AI in children's care. ([Clearcare](https://childreninscotland.org.uk/?p=44754), [CareClarity](https://www.producthunt.com/p/careclarity/careclarity), [Elyndra](https://www.uktech.news/medtech/social-care-platform-elyndra-scores-1-1m-20250627)) | "No provider offers this" will not hold up. Differentiate on daily rule-based compliance, the commissioner view and cluster oversight. Plan a Clearcare import path for external customers. |
| On Amazon Bedrock, only Claude Sonnet 4.6 and Opus 4.6 run in-region in London; newer models route within the EU. ([AWS](https://aws.amazon.com/blogs/machine-learning/enforcing-data-residency-with-single-region-claude-code-on-amazon-bedrock)) | MVP uses Sonnet 4.6 with London in-region inference for UK-only processing. |

### Lief benchmark

[Lief](https://lief.care/) is a children's homes and supported accommodation platform; its feature set is the baseline buyers will compare us against, so the MVP matches it and adds what it lacks: a SCORM-playing LMS, a commissioner portal and an open API.

| Lief feature | Inkfish Intelligence | Release |
|---|---|---|
| Smart Daily Log: pulls incidents, sessions and attendance into the daily log automatically | Auto-assembled daily log from every signed record | MVP |
| Quick Log with voice-to-text | Voice dictation on tablet, AI tidies grammar and suggests Quality Standard tags | MVP |
| Enter once, appears everywhere | Single record feeds chronology, compliance, reports and evidence packs | MVP |
| One-click reports for any date range, Reg 45 and weekly summaries, AI summarising | One-click reports with cited AI summaries and Reg 45 draft | MVP |
| Standards dashboards (SCCIF, Quality Standards) auto-populated | Daily criterion-level compliance engine | MVP |
| AI inspection assistance and best-practice hints written with managers and Reg 44 visitors | In-form guidance and examples, plus inspection-prep pack | MVP guidance, R2 prep pack |
| Staff tasks, rota, leave, training, profiles | Workforce module with tasks, rota, leave and training linked to the LMS | MVP |
| Training expiry alerts | Alerts driven by LMS completions and certificates | MVP |
| DBS checks from inside the platform | DBS tracking in MVP; online DBS checking through a registered umbrella body | R2 |
| Young people can view weekly reports and wellbeing check-ins | Young person app: wellbeing check-ins, own plans in child-friendly form, voice of the child | R2 |
| PDF export of any section | PDF export of records, rota, profiles and evidence packs | MVP |
| Free training courses, on-demand training | Full LMS that plays SCORM 1.2 and 2004 packages, with assignments, certificates and compliance links | MVP |
| Cyber Essentials Plus, ISO 27001, DSPT, trust centre | Same assurance set, with ISO 27001 in Year 1 and a public trust centre | MVP to R2 |
| No integrations named | Public API, webhooks, CSV and connectors | MVP |

## 2. Scope

The MVP covers recording, compliance, assistive AI and a commissioner view for one provider; anything that needs many homes of data or external customers waits for the full system.

| In MVP | Out of MVP (full system) |
|---|---|
| Care recording: daily logs, incidents, physical interventions, missing episodes, key work, education, health, complaints, handovers | Electronic medication administration with barcode scanning (MVP records MAR digitally, no device integration) |
| Child profile, plans and auto-built chronology | Cross-home trends and early-warning analytics |
| Workforce: staff, DBS, supervision, tasks, rota, leave; LMS that plays SCORM 1.2 and 2004 courses | Rota optimisation and payroll; xAPI, cmi5 and course authoring; young person app |
| Rules engine with daily RAG per home, child and standard | Machine-learning risk prediction |
| AI: shift and daily summaries, RM weekly digest, Reg 45 draft | AI chat over the whole group's records |
| Commissioner portal with RM-approved evidence packs | Council system-to-system API |
| Public REST API, webhooks, CSV import and export, MCP server for AI assistants | Prebuilt connectors marketplace |
| Multi-tenant data model and single-tenant admin | Self-serve tenant signup, billing, white-label |
| Responsive PWA with offline drafts | Native iOS and Android apps |

## 3. Users and roles

Six roles ship in the MVP; access is scoped by role, home and, for commissioners, placing authority.

| Role | What they do in MVP | Data scope |
|---|---|---|
| Residential Support Worker | Record logs, incidents, key work, handovers; complete assigned courses | Children in their home |
| Shift Lead | Above plus shift sign-off | Their home |
| Registered Manager | Compliance dashboard, approve AI drafts and evidence packs, supervision, rota, assign training | Their homes |
| Responsible Individual | Oversight across homes, Reg 44 follow-up | All homes in the tenant |
| Commissioner | View approved evidence packs, send requests | Children placed by their authority only |
| Tenant Admin | Users, homes, settings, API keys | Configuration only, no child records by default |

## 4. MVP features and acceptance criteria

Seven features make up the MVP; each is done only when its acceptance criteria pass in user acceptance testing with Inkfish care staff.

**F1 Care recording**
- Record types: daily log, incident, physical intervention, missing episode, medication administration (MAR), key work, education, health, complaint, handover, voice of the child, family time and key relationships (for the proposed enduring-relationships area)
- Each entry tagged to at least one Quality Standard before it can be submitted
- Drafts save offline and sync when the connection returns. Smart daily log assembles each child's day from every signed record; Quick Log takes voice dictation, and AI tidies grammar and suggests Quality Standard tags for staff to confirm
- Signed records are immutable; changes create a new version with a reason
- Accept when: a support worker completes a full shift's records on a tablet in under 20 minutes, and no record can be edited without a version trail

**F2 Child profile and chronology**
- Placement details, placing authority, care and placement plans, risk assessments, behaviour support plan
- Chronology builds automatically from signed records
- Accept when: the RM can produce a filtered chronology for any date range in under 1 minute

**F3 Workforce compliance**
- Staff profiles, qualifications, DBS dates, supervision schedule and notes, start and leave dates (for turnover reporting); tasks, rota and leave requests; training records fed by the LMS (F7)
- CSV import for staff and training data
- Accept when: every expiring item within 30 days shows on the RM dashboard

**F4 Compliance engine**
- Rule packs mapped to the Children's Homes Regulations 2015 and SCCIF (April 2026), versioned and unit-tested, with a draft pack for Ofsted's proposed 4 evaluation areas and secure-fit criteria
- Nightly run plus on-save checks; red/amber/green per home, per child, per Quality Standard
- Each red or amber item creates an action with owner and due date
- Accept when: every status shows the rule, regulation reference and source records behind it

**F5 AI assistant**
- Shift summary, daily home summary, weekly RM coaching digest, Reg 45 first draft; one-click reports for any date range with PDF export
- Every sentence links to the records it came from; drafts need RM approval
- Accept when: 100% of AI sentences carry citations, and the RM accepts 80%+ of drafts with minor edits in UAT

**F6 Commissioner portal**
- Per-child evidence pack, approved by the RM, shared only with the placing authority
- Request and response thread; every view audited
- Accept when: a commissioner from another authority cannot see the child, verified by test

**F7 Learning (LMS with SCORM player)**
- Upload SCORM 1.2 and SCORM 2004 packages (zip); the platform validates the manifest, stores the files and plays them in the browser on tablet or desktop
- Runtime tracks completion, pass or fail, score, time spent and bookmark (resume where the learner stopped)
- Course catalogue with mandatory sets by role: safeguarding, physical intervention, medication, first aid, fire safety, data protection, induction
- Assign by role, home or person; due dates and refresher intervals; reminders by email and in-app
- Completion writes to the training matrix automatically and issues a certificate; expiry turns the compliance engine amber, then red
- Track external qualifications that SCORM cannot deliver: Level 3 Diploma for Residential Childcare (due within 2 years of starting a care role, Regulation 32) and Level 5 for registered managers (within 3 years, Regulation 28), with evidence uploads
- Training compliance per home feeds the Leaders and Managers evidence for Ofsted
- Accept when: a third-party SCORM 1.2 course and a SCORM 2004 course each play, resume after closing the tablet, and record completion and score to the training matrix with no manual step

## 5. MVP architecture

A TypeScript modular monolith and a small Python AI service on AWS London, sharing one PostgreSQL database with row-level security per tenant.

Every user and partner system enters through one edge; external systems connect only through the API, webhooks or files.

| Layer | MVP choice |
|---|---|
| Front end | Next.js (React, TypeScript) PWA, Tailwind; offline drafts in IndexedDB; SCORM 1.2 and 2004 runtime from the open-source scorm-again library in a sandboxed player, with Rustici Engine as the licensed fallback if conformance gaps appear |
| Core API | NestJS (TypeScript), REST with OpenAPI 3.1; includes the Learning module and the MCP server (Streamable HTTP, OAuth 2.1) on the same service layer |
| AI service | Python FastAPI; Claude Sonnet 4.6 on AWS Bedrock with in-region London inference; retrieval with pgvector |
| Rules engine | TypeScript rule packs in the core, versioned in Git |
| Database | Amazon RDS PostgreSQL, row-level security, pgvector |
| Files | Amazon S3 with KMS encryption; course packages served through CloudFront with signed URLs |
| Jobs and events | Redis with BullMQ for scheduled runs; transactional outbox for webhooks |
| Identity | WorkOS AuthKit (OIDC), MFA for all users, tenant SSO via SAML or OIDC when needed |
| Hosting | AWS eu-west-2 (London), ECS Fargate, Terraform, GitHub Actions |
| Monitoring | Sentry, CloudWatch, OpenTelemetry; append-only audit table |

The MVP keeps one deployable core so a team of four can move fast; event bus, analytics warehouse and service splits come in the full system.

## 6. MVP integrations

The MVP ships the integration foundations, not individual vendor connectors: any system can connect through the API, webhooks or files.
- **Public REST API.** /v1, OpenAPI 3.1 spec published, OAuth 2.0 client credentials, scopes per data type, rate limits per tenant.
- **Webhooks.** HMAC-signed, retried with backoff, delivered from an outbox so nothing is lost. MVP events: record.signed, incident.created, rule.status_changed, evidence_pack.approved, staff.training_expiring.
- **CSV import and export.** Staff, training, children and historic records, with a validation report before anything is written; SCORM packages imported from any course vendor.
- **SSO.** Any tenant identity provider over SAML or OIDC.
- **Email and SMS notifications** through a transactional provider for alerts and digests.

All inbound data maps to the Intelligence data model; no feature depends on a third-party field name.

### MCP server

Intelligence ships its own remote MCP (Model Context Protocol) server, so staff can use the platform from any MCP-capable AI assistant, such as Claude, ChatGPT or Copilot, with the same permissions they have in the app.
- **Spec and transport:** current MCP specification (2026-07-28), Streamable HTTP, stateless, at a tenant URL like https://mcp.inkfishintelligence.co.uk
- **Sign-in:** OAuth 2.1 through our identity provider, with MFA. The assistant acts as the signed-in user; row-level security, roles and placing-authority limits apply exactly as in the app
- **Same service layer:** MCP tools call the same core API as the app, so there is one set of rules, one audit trail and no back door
- **Read-first in MVP:** tools that read and draft. Anything that changes a child's record is created as a draft for a human to sign in the app

**MVP tools**

| Tool | What it does | Who can use it |
|---|---|---|
| get_compliance_status | RAG status for a home, child or Quality Standard, with the rules and evidence behind it | RM, RI |
| list_actions | Open actions, owners and due dates | RM, RI |
| search_records | Search signed records in the user's scope, returning record links | All staff, scoped |
| get_child_chronology | Chronology for a child and date range | RM, RI, commissioner for own children |
| get_training_status | Training matrix, expiries and overdue courses for a home or person | RM, RI, staff for self |
| draft_daily_log | Turns dictated notes into a draft log entry, tagged to Quality Standards, for staff to review and sign in the app | Support workers |
| draft_reg45_section | Drafts a Reg 45 section with citations, saved as a draft for RM approval | RM |
| generate_report | One-click report for a date range, returned as a link to the PDF | RM, RI |

**Resources and prompts:** framework criteria and the home's statement of purpose are exposed as read-only resources; prompts such as "prepare me for an Ofsted visit" and "what's overdue this week" are offered as templates.

**Safeguards:** every MCP call is logged with the user, the client app and the tool used; tenants can switch MCP off or limit which tools are allowed; the server returns only what the user is entitled to see, and responses are kept to the minimum needed.

## 7. Security and compliance minimum for go-live

No child's data enters the platform until every item below is done; these are go-live blockers, not backlog.
- Cyber Essentials Plus certified
- Independent CREST-accredited web application and API penetration test passed, criticals and highs fixed and retested
- Platform DPIA and AI impact assessment signed off; processor agreement with Inkfish Care in place
- Data sharing agreement signed with each placing authority before portal access
- UK data residency confirmed for database, files, backups and AI inference
- Encryption in transit and at rest; column-level encryption for sensitive child fields
- MFA enforced for every user; row-level security tested for tenant and authority isolation
- Immutable audit log of every read and write of child data, including every MCP tool call; MCP server inside the pen test scope
- Backup restore tested; RPO 15 minutes, RTO 4 hours
- Incident response and breach notification runbook rehearsed

**Recommended, not blocking:** Data Security and Protection Toolkit (DSPT) submission. It is built for health and adult social care and is not mandatory for children's homes without NHS contracts, but councils often ask for it. ISO 27001 and ISO 42001 certification follow in the full system.

## 8. Delivery

Four phases over about 14 weeks take the MVP to a pen-tested go-live in mid February 2027, with a gate at the end of each phase.

No phase starts until the gate before it passes; dates assume a 2 November start and move with the confirmed first-placement date.

**MVP team**

| Role | FTE | Focus |
|---|---|---|
| Product and technical lead | 1 | Architecture, regulatory mapping, backlog |
| Senior full-stack engineer (TypeScript) | 2 | Core API, PWA, rules engine; plus one more engineer for 10 weeks on the LMS |
| AI engineer (Python) | 1 | AI service, retrieval, evaluation set |
| DevOps and security engineer | 0.5 | AWS, Terraform, CI/CD, Cyber Essentials Plus |
| Product designer | 0.5 | Staff app and dashboards, tested with care staff |
| Care practice adviser (RI) | 0.2 | Form design, rule validation, UAT |

## 9. Launch checklist and success criteria

Go-live happens only when the checklist is complete; success is judged after the first 90 days of live use.

**Launch checklist**
- All seven features pass acceptance criteria in UAT with Inkfish staff
- All Section 7 security items complete
- Every Compass House staff member trained and has signed in on their own device; mandatory course set loaded, assigned and at least the induction course completed
- Historic records and staff data imported and spot-checked
- RM has approved the rule pack and alert thresholds
- Commissioner portal walkthrough done with the first placing authority; MCP server tested with at least two AI assistants, and scope limits verified
- Support rota and hypercare plan for the first 4 weeks

**Success at 90 days**

| Metric | Target |
|---|---|
| Shifts with records completed on platform | 100% |
| Red compliance items older than 7 days | 0 |
| RM time on a Reg 45 report | Under 2 hours |
| AI drafts accepted with minor edits | 80% or more |
| AI sentences with a source citation | 100% |
| Evidence pack turnaround for commissioners | Under 1 working day |
| Availability | 99.9% |

## 10. Risks and open decisions

The two biggest risks are time to first placement and building against an Ofsted framework that is still being finalised.

| Risk | Mitigation |
|---|---|
| MVP not ready before first placement | Fixed scope; any module not ready falls back to paper plus upload, imported later |
| Ofsted confirms changes to SCCIF in early 2027 | Framework stored as versioned data; draft pack for proposed areas already built |
| AI error in a child's record | Draft-only output, citations required, RM approval, evaluation set before go-live |
| Funding for Intelligence lands late | Start with core engineers; phase the rest of the team |
| Staff adoption on shift | Co-design forms with support workers; tablet-first; training before go-live |
| Competitors already selling AI compliance review | Lead with daily rules, commissioner transparency and cluster view, not document review alone |

**Open decisions**
- Compass House first-placement date (sets go-live)
- Build e-MAR fully in MVP, or digital MAR without device integration (current plan)
- Which authorities sign the first data sharing agreements
- Licence terms between Intelligence and Inkfish Care

## Sources
- [Ofsted: Improving the way Ofsted inspects children's social care (consultation, July 2026)](https://www.gov.uk/government/consultations/improving-the-way-ofsted-inspects-childrens-social-care/improving-the-way-ofsted-inspects-childrens-social-care-consultation-document)
- [Ofsted: How Ofsted looks at AI during inspection and regulation](https://www.gov.uk/government/publications/ofsteds-approach-to-ai/how-ofsted-looks-at-ai-during-inspection-and-regulation)
- [AWS: Enforcing data residency with single-Region Claude on Amazon Bedrock](https://aws.amazon.com/blogs/machine-learning/enforcing-data-residency-with-single-region-claude-code-on-amazon-bedrock)
- [CareClarity on Product Hunt](https://www.producthunt.com/p/careclarity/careclarity)
- [UKTN: Elyndra raises £1.1m](https://www.uktech.news/medtech/social-care-platform-elyndra-scores-1-1m-20250627)
- [Children in Scotland: Clearcare](https://childreninscotland.org.uk/?p=44754)
- [RWK Goodman: Care providers and the DSP Toolkit](https://www.rwkgoodman.com/care-providers-are-you-using-the-data-security-and-protection-dsp-toolkit/)
- [Lief: children's homes and supported accommodation software](https://lief.care/)
- [Procedures Online: Qualifications for staff working in children's homes (Regulations 28 and 32)](https://proceduresonline.com/leeds/ch/p_staff_qual.html)
- [Rustici Software: SCORM, xAPI and cmi5 products](https://rusticisoftware.com/llms.txt/)
- [Model Context Protocol: specification changelog (2026-07-28)](https://modelcontextprotocol.io/specification/latest/changelog)
