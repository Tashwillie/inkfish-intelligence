# Inkfish Intelligence — Full System Specification

2026-10-29 · @Inkfish

## 1. Vision

Inkfish Intelligence becomes the quality operating system for children's residential care: it records daily care, checks it against Ofsted's framework every day, gives groups and commissioners live evidence, and turns patterns across homes into early warnings.

The full system serves three markets in order:
- **Inkfish Care** — 32 homes in 8 clusters by 2031, per the investor plan.
- **Other providers** — small and mid-sized groups who need group-level oversight under the new provider oversight regime, either as their recording system or as an intelligence layer over the one they already use.
- **Commissioners and regional care co-operatives** — free evidence views that make Intelligence the expected standard for transparency.

**Design principles**
- Rules decide compliance; AI explains and drafts. Never the reverse.
- The regulatory framework is data, not code, so Ofsted changes are a configuration release.
- Every claim traces to a signed record.
- Built for the smallest home first: 1 to 2 children, small teams, tablets on shift.
- Open by default: API, webhooks, MCP and imports so nobody has to rip out existing systems, and staff can work from the AI assistant they already use.

## 2. Research that shapes the design

Ofsted is rewriting how children's homes are graded, the 2026 Act adds group-level oversight, and competitors already sell AI document review, so the platform must be framework-agnostic, group-aware and differentiated on daily evidence.

**Regulation**

| Finding | Design response |
|---|---|
| SCCIF children's homes guidance updated 1 April 2026. Ofsted's consultation (closed 28 September 2026) proposes 4 evaluation areas: experiences and progress, enduring relationships (new), help and protection, leaders and managers. Response due early 2027; SCCIF changes phase in spring 2027 to spring 2028. | Framework-as-data engine; enduring-relationships module; versioned rule packs per framework. |
| Proposed 5-point scale and "secure fit" grading: every criterion for a grade must be met. | Criteria-level evidence tracking: for each criterion, which records prove it and where gaps are. |
| Proposed report cards may publish staff qualifications, length of stay, staff turnover and distance from home. | These become first-class metrics on group and commissioner dashboards. |
| Children's Wellbeing and Schools Act 2026: provider oversight regime (Ofsted can require group improvement plans), financial oversight scheme for "difficult to replace" providers, power to cap profits, regional care co-operatives, fines for unregistered homes. | Group oversight module, cross-home quality reporting, optional financial transparency pack, RCC-level commissioner views. |
| Ofsted does not evaluate AI tools; it evaluates provider decisions and their impact on children. | Decision log for every AI output: who approved, what changed, why. |

**Market**

| Player | What they do | Implication |
|---|---|---|
| Clearcare | Children's homes management software used by over half of UK children's homes | Incumbent recording system; build an import and sync connector so providers can adopt Intelligence without switching |
| CareClarity | Seven AI tools that review care documents against SCCIF and the Quality Standards | AI document review is already a product; it is a feature, not our moat |
| Elyndra | AI operating system for social care, children's care first; raised £1.1m | Funded direct competitor in AI for children's care |
| Log my Care, Nourish, Person Centred Software | Adult-focused care recording | Not children's-home specific; weak on SCCIF |

**Lief** ([lief.care](https://lief.care/)) is the closest like-for-like competitor: built for children's homes and supported accommodation, with smart daily logs, voice Quick Log, one-click and Reg 45 reports, AI summarising, SCCIF and Quality Standards dashboards, inspection hints, staff tasks, rota, leave and training records, in-app DBS checks, a young-person view, PDF export, and Cyber Essentials Plus, ISO 27001 and DSPT. It names no integrations and offers training courses but no LMS. Intelligence matches its feature set and adds a SCORM-playing LMS, commissioner portal, group oversight and an open API.

**Where Intelligence wins:** daily rule-based compliance at criterion level, live commissioner evidence, cluster and group oversight built for the provider oversight regime, and an open API.

## 3. Users, tenants and access

A tenant is a provider organisation; inside it, access flows down a hierarchy of group, cluster, home and child, and commissioners sit outside every tenant with access only to children they placed.

**Hierarchy:** Tenant → Group (optional, for multi-entity owners) → Cluster → Home → Child.

| Role | Scope | Key capabilities |
|---|---|---|
| Residential Support Worker | Home | Record, view own shift, handovers |
| Shift Lead | Home | Sign off shifts, review incidents |
| Registered Manager | 1 to 2 homes | Compliance, approvals, supervision, Reg 45, evidence packs |
| Responsible Individual | Tenant | Cross-home oversight, Reg 44 actions, statement of purpose alignment |
| Group Quality Lead | Group | Provider oversight reporting, benchmarking, improvement plans |
| Reg 44 Independent Visitor | Assigned home, time-boxed | Read, submit visit report |
| Clinical partner | Assigned children | Therapy notes, consultation records |
| Commissioner / Social Worker | Children their authority placed | Evidence packs, requests, placement reviews |
| RCC Analyst | Aggregated, anonymised data across providers in the region | Sufficiency and quality trends, no identifiable records |
| Tenant Admin | Tenant config | Users, homes, forms, integrations, billing |
| Platform Support | None by default | Break-glass only, tenant-approved and logged |

Access control combines role-based permissions with attribute rules (home, placing authority, relationship to child) enforced in the database by row-level security.

## 4. Product modules

Fourteen modules make up the full platform; seven ship in the MVP and are extended here.

| # | Module | Full-system capability | First release |
|---|---|---|---|
| M1 | Care recording | All record types, configurable forms per tenant, offline-first, smart daily log assembled from every record, Quick Log voice dictation with AI grammar and tagging, enter-once data reuse, in-form best-practice hints, photo and document capture, child-friendly voice-of-the-child input, PDF export | MVP, extended in R2 |
| M2 | Child record | Plans, risk assessments, chronology, health and education passports, life-story and identity work, transitions and next-move planning | MVP, extended in R2 |
| M3 | Enduring relationships | Map of people important to each child, family time logs, contact quality, relationship continuity metrics (staff consistency, key worker changes) | R2 |
| M4 | Medication (e-MAR) | Prescriptions, administration with barcode or NFC checks, stock control, PRN protocols, errors and near misses, pharmacy integration | MVP basic, R2 full |
| M5 | Workforce | Staff records, qualifications, DBS (online checks through an umbrella body in R2), tasks, rota, leave, supervision, staffing ratios, turnover and agency use; training matrix fed by M13 | MVP, extended in R2 |
| M6 | Compliance engine | Framework-as-data, criterion-level evidence for secure-fit grading, daily RAG, actions, Reg 44 and Reg 45 workflows, statement of purpose alignment checks | MVP, extended in R2 |
| M7 | AI assistant | Summaries, coaching digest, Reg 45 drafting, chronology narrative, cited search, dictation clean-up, inspection preparation pack | MVP, extended in R2 |
| M8 | Commissioner portal | Evidence packs, requests, placement reviews, outcome tracking per child; council system API | MVP, API in R3 |
| M9 | Group oversight | Cross-home and cross-cluster dashboards, benchmarking, provider oversight improvement plans, Ofsted report card metrics | R2 |
| M10 | Early warning | Pattern detection across homes: incident clustering, missing episode escalation, staffing instability, placement breakdown signals | R3 (needs data from many homes) |
| M11 | Regional insight | Anonymised, aggregated views for regional care co-operatives: sufficiency, quality and outcomes | R3 |
| M12 | Platform | Self-serve tenant onboarding, white-label, billing, connector marketplace, admin console | R2 to R3 |

| # | Module | Full-system capability | First release |
|---|---|---|---|
| M13 | Learning (LMS) | Plays SCORM 1.2 and 2004 in MVP; xAPI and cmi5 with a built-in learning record store in R2. Course catalogue, mandatory sets by role, assignment by role or home, refresher cycles, quizzes and certificates, resume on any device, offline download for tablets, manager sign-off for practical competencies (e.g. medication observation), Level 3 and Level 5 diploma tracking against Regulation 32 and 28 deadlines, learning linked to supervision and incidents (an incident can trigger a refresher), course marketplace for partner content | MVP, extended in R2 |
| M14 | Young person app | Wellbeing check-ins, own plans and weekly reports in child-friendly language, wishes and feelings, complaints, all feeding voice-of-the-child evidence | R2 |

**How Learning ties into the rest of the platform**
- Completions and expiries update the training matrix and the compliance engine the same day
- An incident type (e.g. a medication error) can automatically assign a refresher course to the staff involved, with RM approval
- Supervision notes can set learning goals, and the RM coaching digest shows team learning gaps
- Training compliance and qualification progress feed the Leaders and Managers evaluation area and Ofsted report card metrics (staff qualifications)
- Group dashboards compare training compliance across homes and clusters

## 5. Architecture

The MVP's modular monolith grows into a small set of services around an event bus, with an analytics plane split from the live database; services are split out only when scale or team size demands it.

Core services publish every change to the event bus; connectors and analytics consume from it, so external systems and dashboards never load the live database.

**Full-system stack**

| Layer | Choice | Why |
|---|---|---|
| Web and staff apps | Next.js PWA; React Native app in R2 for offline-heavy shifts and device features (NFC for e-MAR) | One design system, native where it matters |
| Core services | NestJS (TypeScript): Care, Compliance, Workforce, Learning, Evidence, Tenancy | Same language end to end; modules split into services when needed |
| Compliance engine | TypeScript rules runtime reading framework definitions from the database | Framework changes ship as data |
| AI services | Python FastAPI; Claude on Amazon Bedrock (London in-region for UK-only data); pgvector, then OpenSearch at scale | Grounded retrieval, UK residency |
| Event bus | Amazon EventBridge and SQS with a transactional outbox | Reliable integration and decoupled services |
| Operational database | Amazon Aurora PostgreSQL with row-level security; dedicated databases for large tenants | Isolation and scale |
| Analytics | Change data capture to S3 data lake, dbt models, Amazon Redshift Serverless or DuckDB-based warehouse | Group and regional insight off the live path |
| Files | S3 with per-tenant KMS keys; SCORM and video course content through CloudFront with signed URLs | Tenant-level crypto separation |
| Identity | WorkOS (OIDC and SAML SSO, directory sync, MFA) | Any customer identity provider |
| Integration | Public API gateway, webhooks, connector workers, SFTP | Open to any system |
| Infrastructure | AWS eu-west-2 (London) across 3 availability zones; immutable backups in a separate AWS account; Terraform; ECS Fargate | UK residency, no servers to manage |
| Observability | OpenTelemetry, Grafana or CloudWatch, Sentry, immutable audit store (S3 Object Lock) | Tamper-evident audit for inspections |

## 6. Data model and framework-as-data

Two halves: care data that never changes once signed, and framework data that changes whenever Ofsted or the regulations do; the compliance engine joins them every day.

**Care data (append-only)**

| Entity | Purpose |
|---|---|
| Tenant, Group, Cluster, Home | Organisation hierarchy, Ofsted URN, statement of purpose |
| Child, Placement | Child profile, placing authority, legal status, dates; drives commissioner access |
| Record (base) and subtypes | Daily log, incident, physical intervention, missing episode, medication event, key work, education, health, complaint, family time, voice of the child |
| Relationship | People important to the child, contact plans, continuity |
| StaffMember, Qualification, Training, Supervision, Shift | Workforce data and who was on shift |
| Action | Owner, due date, status; closes every gap |
| AIOutput, Approval | Draft, citations, model and prompt version, approver and edits |
| EvidencePack | Approved per-child evidence and who it was shared with |
| AuditEvent | Every read and write of child data |
| ExternalRef | Mapping to IDs in other systems |

**Framework data (versioned)**

| Entity | Purpose |
|---|---|
| Framework | e.g. SCCIF children's homes (April 2026), SCCIF renewed (2027), Quality Standards 2015 |
| EvaluationArea | e.g. experiences and progress, enduring relationships, help and protection, leaders and managers |
| Criterion | One evaluable statement, with grade level (expected, strong, exceptional) for secure fit |
| EvidenceRule | Which record types and fields evidence a criterion, with thresholds |
| RegulationRef | Link to the regulation or standard behind each criterion |

Records are tagged once to Quality Standards; mappings from standards to each framework's criteria live in framework data, so a new framework re-maps existing evidence without re-tagging.

## 7. AI and intelligence layer

Intelligence grows in three tiers: deterministic rules from day one, assistive AI with human approval from the MVP, and statistical early warning only once enough homes generate enough data.

| Tier | What it does | When | Guardrail |
|---|---|---|---|
| 1. Rules | Status, due dates, thresholds, criterion coverage | MVP | Every status explains its rule and evidence |
| 2. Assistive AI | Summaries, coaching, Reg 45 and inspection-prep drafts, cited search, dictation clean-up | MVP onward | Draft-only, citations required, human approval, decision log |
| 3. Early warning | Incident clustering, escalation patterns, staffing instability, placement breakdown signals | R3, around 20+ homes | Signals, never scores of children; reviewed by RI; bias and fairness testing |

**Model approach**
- Claude Sonnet 4.6 on Amazon Bedrock with London in-region inference for UK-only processing; review newer models as in-region availability expands
- A model gateway inside the AI service so models can be swapped per task without code changes
- No fine-tuning on child data; quality comes from retrieval, prompts and evaluation
- Prompt caching for framework and policy context to cut cost

**Assurance**
- Evaluation set of synthetic records, re-run on every prompt or model change
- Monthly human review sample; acceptance and correction rates tracked per feature
- AI impact assessment and risk register under ISO 42001
- Transparency page for staff, children and commissioners explaining what AI does and does not do

## 8. Integration platform

Intelligence connects to anything through one canonical data model, a public API, signed webhooks, an MCP server and a connector framework, so providers can adopt it without replacing the systems they already run.

**Building blocks**
- **Public API** — versioned REST with OpenAPI 3.1, OAuth 2.0, per-scope tokens, rate limits, sandbox tenants and published SDKs (TypeScript, Python).
- **Webhooks** — HMAC-signed, retried, replayable from a delivery log; tenants subscribe per event type.
- **Connector framework** — each connector implements auth, pull, push, mapping and health check; field mappings configured per tenant in the admin console.
- **Bulk** — CSV and SFTP for onboarding and systems without APIs, with validation reports.
- **Identity** — SAML and OIDC SSO, SCIM directory sync for users and leavers.

**MCP server (AI assistant access)**

A remote MCP server lets staff, managers, groups and commissioners work with Intelligence from any MCP-capable AI assistant (Claude, ChatGPT, Copilot or a provider's own agents), with the same permissions as the app.

| Aspect | Design |
|---|---|
| Protocol | MCP specification 2026-07-28: stateless Streamable HTTP, server/discover, multi round-trip requests for confirmations, tasks extension for long jobs such as report generation |
| Auth | OAuth 2.1; our identity service is the authorisation server; client registration by Client ID Metadata Documents; tokens scoped per tenant, role and tool |
| Permissions | Same row-level security and role rules as the app; commissioners see only children their authority placed |
| Writes | MVP is read and draft only. R2 adds confirmed writes (e.g. complete a task, assign a course, approve a draft) using a confirmation step before anything changes |
| Governance | Per-tenant allow-list of tools and clients; every call logged with user, client and tool; rate limits; OpenTelemetry tracing |
| Hosting | Runs as a thin layer over the core services in the London region; no separate copy of data |

**Tool set by release**

| Release | Tools |
|---|---|
| MVP | Compliance status, actions, record search, chronology, training status, draft daily log, draft Reg 45 section, generate report |
| R2 | Approve drafts, assign and track courses, rota and leave lookups, group dashboards, evidence pack requests for commissioners, inspection-prep pack |
| R3 | Early-warning signals, regional insight for RCCs, tenant admin tools, MCP listing in public MCP registries for external providers |

MCP is a second front door, not a second system: it adds no new data store, and AI clients bring their own model, so MCP use adds no Bedrock cost to us.

**Connector roadmap**

| Category | Purpose | Release |
|---|---|---|
| Incumbent children's home systems (e.g. Clearcare) | Import history; sync records for providers who keep their recording tool | R2 |
| HR, payroll and rota tools | Staff, shifts, qualifications, leavers | R2 |
| External LMSs and course vendors | Import SCORM courses; exchange xAPI statements with other LMSs and learning record stores; sync completions for staff trained elsewhere | R2 |
| Pharmacy and e-prescribing | Prescriptions into e-MAR | R2 |
| Accounting tools | Placement fees and invoicing data | R3 |
| Council children's case management systems | Evidence and placement data to placing authorities | R3, as councils allow |
| Education systems (virtual schools, attendance) | Attendance and PEP data | R3 |
| Email, SMS, Teams-style chat | Alerts and digests | MVP |

## 9. Security, compliance and assurance

Assurance builds in layers: Cyber Essentials Plus and a pen test at MVP, ISO 27001 and 42001 certification within the first commercial year, and per-tenant controls as external customers arrive.

| Area | MVP | Full system |
|---|---|---|
| Certification | Cyber Essentials Plus | ISO 27001, ISO 42001; DSPT where councils ask |
| Testing | Pre-launch CREST pen test | Annual pen test plus after major releases; continuous scanning; bug bounty from R3 |
| Data protection | Platform DPIA, AI impact assessment, processor agreement | Per-tenant DPIA templates, data sharing agreement library per authority, DPO service |
| Isolation | Row-level security | Per-tenant KMS keys; dedicated databases for large tenants |
| Residency | London region for data and AI | Same; documented sub-processor list |
| Audit | Append-only audit table | Immutable store with object lock; tenant export for Ofsted and investigations |
| Access | MFA, role-based access | Attribute-based access, SCIM deprovisioning, quarterly access reviews |
| Resilience | Backups, tested restore | Multi-AZ, immutable cross-account backups, annual disaster recovery exercise |

**Safeguarding by design:** records cannot be deleted, only amended with reasons; safeguarding alerts go to named people; break-glass access requires tenant approval and triggers review.

## 10. Non-functional requirements

The full system is sized for 500 homes and 50,000 records a day, five years out, with the same availability homes need today.

| Area | Requirement |
|---|---|
| Scale | 500 homes, 5,000 staff users, 50,000 records a day, 200 tenants |
| Availability | 99.9% monthly; 99.95% target from R3 |
| Offline | Full shift offline on native app; conflict-safe sync |
| Performance | p95 page load under 2 s on 4G; record save under 500 ms; group dashboards under 3 s |
| Recovery | RPO 5 minutes, RTO 2 hours by R3 |
| Accessibility | WCAG 2.2 AA; plain language; usable by staff with low digital confidence |
| Data retention | Configurable per tenant to children's records rules, with legal hold |
| Maintainability | Every rule and framework criterion has automated tests; infrastructure as code; zero-downtime deploys |

## 11. Product roadmap beyond MVP

Four releases take Intelligence from one home in February 2027 to a multi-tenant platform by 2028, each unlocked by a gate tied to homes live or regulatory change.

Early warning waits for around 20 homes of data because pattern detection on 1 to 6 homes would mostly produce noise.

**Release scope**

| Release | Timing | Headline scope |
|---|---|---|
| MVP | Feb 2027 | Compass House live: recording, compliance, assistive AI, commissioner portal |
| R2 | Q2 to Q4 2027 | Native app, full e-MAR, enduring relationships, group oversight, MCP write tools, xAPI and cmi5 learning, young person app, online DBS checks, renewed SCCIF pack, incumbent-system and HR connectors, ISO 27001, first external tenant |
| R3 | 2028 | Early warning, regional insight for RCCs, council API, connector marketplace, self-serve onboarding, ISO 42001 |
| R4 | 2029 to 2031 | Scale to 500 homes, white-label, benchmarking products, analytics for commissioners |

## 12. Commercial model

Price per registered home per month, with a lower-priced intelligence-only tier for providers who keep their existing recording system; commissioners and regional co-operatives use their views free.

| Tier | For | Includes | Proposed price |
|---|---|---|---|
| Intelligence | Providers keeping another recording system | Connector sync, compliance engine, AI assistant, commissioner portal | £250 per home per month |
| Complete | Providers using Intelligence as their system of record | Everything in Intelligence plus recording, e-MAR, workforce | £450 per home per month |
| Group | Groups of 10+ homes | Complete plus group oversight, benchmarking, SSO, dedicated support | £550 per home per month, volume discounts |
| Commissioner | Placing authorities and RCCs | Evidence views for placed children; anonymised regional insight | Free |

Prices are working assumptions to test with providers, not market data. Inkfish Care pays under the licence agreement between the two companies. Onboarding and data migration are charged once per tenant.

**Learning add-on:** providers on the Intelligence tier can add the LMS on its own, proposed at £4 per staff user per month; it is included in Complete and Group. This is also a working assumption to test.

## 13. Risks

Regulatory change and a funded, crowded market are the main strategic risks; both are answered by building framework-agnostic and integration-first.

| Risk | Impact | Mitigation |
|---|---|---|
| Ofsted's final SCCIF model differs from the consultation | Medium | Framework-as-data; criteria loaded when Ofsted publishes, early 2027 |
| Incumbents add AI features | High | Win on daily criterion-level evidence, group oversight and commissioner transparency; integrate with incumbents rather than replace them |
| Too little data for early warning | Medium | Tier 3 only after 20+ homes; pool anonymised data across consenting tenants |
| AI error in a child's record | High | Draft-only, citations, approval, evaluation sets, decision log |
| UK-only AI processing limits model choice | Medium | Model gateway; re-evaluate as Bedrock in-region availability grows |
| Councils slow to sign data sharing agreements | Medium | Template agreement; start with authorities that already place with Inkfish |
| Profit-cap or market regulation changes provider budgets | Medium | Intelligence tier priced to save more than it costs; free commissioner side builds demand |

## Sources
- [Ofsted: Improving the way Ofsted inspects children's social care (consultation, July 2026)](https://www.gov.uk/government/consultations/improving-the-way-ofsted-inspects-childrens-social-care/improving-the-way-ofsted-inspects-childrens-social-care-consultation-document)
- [Ofsted: How Ofsted looks at AI during inspection and regulation](https://www.gov.uk/government/publications/ofsteds-approach-to-ai/how-ofsted-looks-at-ai-during-inspection-and-regulation)
- [Together Trust: Children's Wellbeing and Schools Act 2026, key reforms](https://www.togethertrust.org.uk/?p=5736)
- [DfE: Provider Oversight Regime impact assessment](https://assets.publishing.service.gov.uk/media/6a73658c3a690e9ef0ea6c8b/DfE-RP-03_-_CSC_Provider_Oversight_Regime_-_IA.pdf)
- [AWS: Single-Region Claude on Amazon Bedrock](https://aws.amazon.com/blogs/machine-learning/enforcing-data-residency-with-single-region-claude-code-on-amazon-bedrock)
- [Children in Scotland: Clearcare](https://childreninscotland.org.uk/?p=44754)
- [CareClarity on Product Hunt](https://www.producthunt.com/p/careclarity/careclarity)
- [UKTN: Elyndra raises £1.1m](https://www.uktech.news/medtech/social-care-platform-elyndra-scores-1-1m-20250627)
- [Lief: children's homes and supported accommodation software](https://lief.care/)
- [Procedures Online: Qualifications for staff working in children's homes](https://proceduresonline.com/leeds/ch/p_staff_qual.html)
- [Rustici Software: SCORM, xAPI and cmi5 products](https://rusticisoftware.com/llms.txt/)
- [Model Context Protocol: specification changelog (2026-07-28)](https://modelcontextprotocol.io/specification/latest/changelog)
