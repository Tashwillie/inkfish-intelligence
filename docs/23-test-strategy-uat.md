# 23 · Test Strategy and UAT Plan

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sources:** 00b acceptance criteria, doc 04 SRS
UAT runs in Phase 4 (1–12 Feb 2027) at Compass House with Inkfish care staff. Go-live requires every feature's acceptance criteria to pass.

## 1. Test levels

| Level | What | Who | When | Exit criteria |
|---|---|---|---|---|
| Unit | Functions, rules, components | Engineers | Every PR | Coverage thresholds (rules/API 80%+, every rule tested) |
| Contract | API vs OpenAPI; AI service contract | Engineers | Every PR | 100% pass |
| Integration | DB + RLS, outbox/webhooks, SCORM runtime, Bedrock calls | Engineers | Every merge | 100% pass |
| Isolation (security) | Cross-tenant and cross-authority access attempts | Engineers | Every merge | 0 leaks (go-live blocker) |
| End-to-end | Journeys J1–J7 in Playwright | Engineers/QA | Nightly on staging | Pass |
| Accessibility | axe in CI + manual keyboard and screen reader | Designer/QA | Each release | No serious/critical issues |
| Performance | k6: record save, dashboards, nightly run duration | DevOps | Phase 4 | Save < 500 ms p95; page < 2 s on throttled 4G |
| AI evaluation | Golden set, citation coverage, red-flag recall | AI engineer + RI | Every prompt/model change; Gate 3 | Targets in doc 11 |
| SCORM conformance | 1.2 and 2004 packages incl. vendor courses | Engineer | Phase 2–3 | All test packages play, resume, record |
| Security | CREST pen test (web, API, MCP), CE+ | External | Phase 4 | Criticals/highs fixed and retested |
| Restore | Backup restore drill | DevOps | Phase 4 | RPO 15 min / RTO 4 h met |
| UAT | Real tasks with Compass House staff on their devices | RM, RSWs, RI, first commissioner | Phase 4 | Acceptance criteria below |

## 2. Test data
- Synthetic only outside production: fictional children, staff and incidents written with the RI so they are realistic.
- No production data in any test environment.
- Golden AI set includes safeguarding scenarios, injection attempts and diverse cultural contexts.

## 3. UAT entry criteria
- [ ] All features deployed to staging with synthetic data
- [ ] No open critical or high defects
- [ ] UAT accounts created for every participant; MFA enrolled
- [ ] Testers briefed (30-minute session) and scripts printed/available on tablet
- [ ] RI has signed off forms and rule pack (Gate 2)

## 4. UAT scripts

### UAT-01 · Record a full shift (F1)
**Tester:** RSW · **Device:** home tablet
1. Sign in with MFA. 2. Read handover. 3. Create daily log for Child A using Quick Log dictation. 4. Confirm suggested tags; add child's own words. 5. Log an incident and a physical intervention. 6. Record medication given and one PRN. 7. Switch off Wi-Fi, create a key work draft, switch on, confirm sync. 8. Submit for sign-off.
**Pass:** complete in under 20 minutes; all records tagged; offline draft synced with no loss.

### UAT-02 · Immutability (F1)
**Tester:** Shift Lead
1. Sign off the shift. 2. Try to edit a signed record. 3. Amend with a reason.
**Pass:** direct edit impossible; amendment creates version with reason and audit entry.

### UAT-03 · Chronology (F2)
**Tester:** RM · Filter Child A's chronology for a 3-month period by type.
**Pass:** produced in under 1 minute; matches source records.

### UAT-04 · Workforce expiries (F3)
**Tester:** RM · Import staff CSV with one DBS and one training item expiring within 30 days.
**Pass:** both appear on the dashboard; invalid row rejected with a reason.

### UAT-05 · Compliance explanation (F4)
**Tester:** RM · Open an amber item.
**Pass:** shows rule, regulation reference and source records; an action exists with owner and due date; closing it with evidence turns the item green after recalculation.

### UAT-06 · AI drafts (F5)
**Tester:** RM · Generate a shift summary, a weekly digest and a Reg 45 section.
**Pass:** every sentence has a working citation; RM rates each output (accept / minor / major / reject); ≥ 80% accept or minor across the UAT sample; Reg 45 section reviewed in a time consistent with < 2 h per cycle.

### UAT-07 · Commissioner isolation (F6)
**Testers:** RM + commissioner from Authority X + test user from Authority Y
1. RM approves Child A's pack (placed by X). 2. X views it. 3. Y tries to find Child A by search, URL and MCP.
**Pass:** X sees pack; Y sees nothing; both views/attempts in audit.

### UAT-08 · SCORM (F7)
**Tester:** RSW · Play a third-party SCORM 1.2 course and a 2004 course; close tablet mid-way; resume; complete.
**Pass:** resumes at bookmark; completion and score written to matrix automatically; certificate issued.

### UAT-09 · Training expiry turns compliance amber (F7 + F4)
**Tester:** RM · Set a course to expire; run compliance.
**Pass:** item amber then red as configured; action created.

### UAT-10 · MCP (F8)
**Testers:** RM and RSW, two different AI assistants
1. Connect with OAuth + MFA. 2. RM asks for overdue actions and compliance status. 3. RSW uses `draft_daily_log`. 4. RSW tries `get_compliance_status`.
**Pass:** RM results match app; RSW draft appears in app for signing; RSW denied compliance tool; all calls audited.

### UAT-11 · Safeguarding alert
**Tester:** RSW · Flag a record as safeguarding concern.
**Pass:** named people alerted within [1] minute ⚠; acknowledgement recorded; no child name in email/SMS.

## 5. Defect management

| Severity | Definition | Go-live rule |
|---|---|---|
| Critical | Data leak, data loss, safety risk, blocks a core journey | Must fix |
| High | Major function wrong, no workaround | Must fix |
| Medium | Workaround exists | Fix or accept with RM sign-off |
| Low | Cosmetic | Backlog |

## 6. Sign-off

| Role | Signs |
|---|---|
| Registered Manager | Feature acceptance |
| RI | Forms, rules, AI output quality |
| Product lead | Overall readiness |
| ISO | Security blockers |

## Open questions

- [ ] Safeguarding alert time target
- [ ] Which two AI assistants for MCP UAT (e.g. Claude and Copilot)
- [ ] Commissioner availability for UAT-07
