# 06 · Roadmap and Release Plan

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sources:** 00b §8, 00c §11, MVP Pitch deck

## 1. MVP delivery (14 weeks)

Dates assume a 2 November 2026 start and move with Compass House's confirmed first-placement date. Holiday break 21 December – 1 January. No phase starts until the gate before it passes.

| Phase | Dates | Scope | Exit gate |
|---|---|---|---|
| 1 Foundations | 2 – 20 Nov 2026 | AWS accounts, Terraform, CI/CD, sign-in (WorkOS, MFA), tenancy and RLS, data model, DPIA started, framework-as-data schema, co-design sessions with RSWs | **Gate 1:** architecture approved, DPIA draft reviewed |
| 2 Core build | 23 Nov – 18 Dec 2026 | Care recording incl. digital MAR, child profile and chronology, workforce, LMS and SCORM player, rules engine v1 | **Gate 2:** RI signs off forms and rule pack |
| 3 AI, portal, MCP | 4 – 29 Jan 2027 | Shift/daily summaries, RM digest, Reg 45 draft, commissioner portal, API, webhooks, CSV, MCP server | **Gate 3:** AI evaluation passed (citation coverage 100%, acceptance trend toward 80%) |
| 4 Go-live | 1 – 12 Feb 2027 | CREST pen test and retest, Cyber Essentials Plus, staff training, UAT, data import, hypercare plan | **Go-live gate:** pen test clear, all security blockers done (doc 17), launch checklist complete |

### Go-live checklist
- [ ] All seven features pass acceptance criteria in UAT with Inkfish staff
- [ ] All go-live security blockers complete
- [ ] Every Compass House staff member trained and signed in on their own device; mandatory course set assigned; induction completed
- [ ] Historic records and staff data imported and spot-checked
- [ ] RM approved rule pack and alert thresholds
- [ ] Commissioner portal walkthrough with first placing authority; data sharing agreement signed
- [ ] MCP server tested with at least two AI assistants; scope limits verified
- [ ] 4-week hypercare rota in place

## 2. Releases beyond MVP

| Release | Timing | Headline scope | Unlocked by |
|---|---|---|---|
| **MVP** | Feb 2027 | Compass House live: recording, compliance, assistive AI, commissioner portal, LMS, API, MCP | Go-live gate |
| **R2** | Q2 – Q4 2027 | Native app, full e-MAR, enduring relationships module, group oversight, MCP write tools (with confirmation), xAPI and cmi5, young person app, online DBS checks, renewed SCCIF pack, incumbent-system (e.g. Clearcare) and HR connectors, ISO 27001, first external tenant | ~6 homes live; Ofsted response published |
| **R3** | 2028 | Early warning (needs ~20 homes of data), regional insight for RCCs, council API, connector marketplace, self-serve onboarding, ISO 42001 | 20+ homes; external tenants |
| **R4** | 2029 – 2031 | Scale to 500 homes, white-label, benchmarking products, analytics for commissioners | Commercial traction |

## 3. Team plan

| Period | Team | Model |
|---|---|---|
| MVP (Nov 2026 – Feb 2027) | Product lead, 2 senior full-stack, 1 AI, 0.5 DevOps, 0.5 designer, 0.2 RI adviser; +1 full-stack for 10 weeks (LMS) and 10 days (MCP) | Contractors |
| R2 (Mar – Oct 2027) | 3 full-stack, 1 AI, 0.5 DevOps, 0.5 design, 0.5 QA | Employed hires (recommended) |

## 4. Release management

- **Cadence:** fortnightly releases after go-live; hotfixes as needed.
- **Environments:** dev → staging (synthetic data only) → production.
- **Release notes:** every release; rule pack and framework changes notified to tenants in advance.
- **Feature flags:** per tenant, for R2 features and framework switches.

## 5. Dependencies

| Dependency | Needed by | Owner |
|---|---|---|
| Compass House first-placement date | Now (sets go-live) | Inkfish Care |
| Funding / build approval | 2 Nov 2026 | Board |
| Contractor team in place | 2 Nov 2026 | Product Lead |
| RI availability 1 day/week | Phase 1 onward | Inkfish Care |
| First placing authority data sharing agreement | Before portal access | Inkfish Care + council |
| Pen test supplier booked | Early Jan 2027 | DevOps |
| Cyber Essentials Plus assessor booked | Jan 2027 | DevOps |
| Bedrock in-region model access confirmed | Phase 1 | AI engineer |

## Open questions

- [ ] Confirmed first-placement date
- [ ] Which authority signs the first data sharing agreement (PRD mentions Dudley commissioners)
- [ ] Hypercare staffing over the first 4 weeks (who is on call overnight)
