# 18 · Incident Response and Breach Notification Plan

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Owner:** Information Security Officer · **Go-live blocker:** rehearsed (tabletop) before go-live

## 1. Scope
Security incidents, personal data breaches, service outages, AI incidents (harmful or wrong output reaching a record or council) and safeguarding-relevant system failures affecting Inkfish Intelligence and its tenants.

## 2. Severity

| Sev | Definition | Examples | Response |
|---|---|---|---|
| **1 Critical** | Confirmed or likely exposure of child data; tenant/authority isolation failure; platform unavailable during care hours | Commissioner sees another authority's child; credential compromise with child-data access; full outage | Immediate; incident lead within 15 min; controller notified within [24] h at latest |
| **2 High** | Potential exposure contained; major feature down; AI output with wrong facts approved into a record | Vulnerability under active exploitation, no evidence of access; AI summary misattributes an incident | Within 1 h |
| **3 Medium** | Degraded service; minor policy breach; no personal data at risk | Webhook failures; one user's MFA misconfigured | Same working day |
| **4 Low** | Near miss; informational | Phishing email reported, not clicked | Within 2 working days |

## 3. Roles

| Role | Who | Duties |
|---|---|---|
| Incident Lead | ISO (deputy: tech lead) ⚠ name | Runs the response, decisions, timeline |
| Technical Lead | On-call engineer | Contain, investigate, fix |
| Comms Lead | Product lead | Tenant, council and internal comms |
| DPO / specialist | [Name/service] | Breach assessment, ICO advice |
| Controller contact | Inkfish Care RI / DPO | Controller decisions, ICO report, notifying individuals |
| Safeguarding lead | Tenant RM / RI | Assess impact on children; any safeguarding actions |

## 4. Phases

1. **Detect and report.** Anyone reports to [incident channel / phone] immediately. Alerts from monitoring page on-call.
2. **Triage (≤ 15 min for Sev 1).** Assign severity; open incident record (time, reporter, systems, data involved).
3. **Contain.** Revoke tokens/sessions, disable affected accounts or features (kill switches: MCP off, AI off, portal off per tenant), block IPs, isolate resources. Preserve evidence (snapshots, logs) before changes where possible.
4. **Assess personal data breach.** What data, whose, how many, likely consequences. Use audit log to identify every read.
5. **Notify** (see §5).
6. **Eradicate and recover.** Fix root cause, restore from backup if needed, verify integrity, monitor.
7. **Post-incident review within 5 working days.** Blameless; root cause; actions with owners; update threat model, runbooks and training.

## 5. Notification timeline (personal data breaches)

| Who notifies | Whom | When | Basis |
|---|---|---|---|
| Inkfish Intelligence (processor) | Controller (Inkfish Care or other tenant) | Without undue delay, target within [24] h of awareness ⚠ DPA term | UK GDPR Art 33(2) |
| Controller | ICO | Within 72 hours of controller becoming aware, unless unlikely to result in a risk | Art 33 |
| Controller | Affected individuals (children via appropriate adults, families, staff) | Without undue delay if high risk | Art 34 |
| Controller | Placing authorities of affected children | Per DSA, within [24] h | DSA |
| Controller | Ofsted | If it meets Reg 40 serious-event criteria ⚠ RI to assess | Children's Homes Regs |
| Platform | Police / NCSC / Action Fraud | Where criminal activity suspected | As applicable |

Record every breach in the breach log, including those not reported to the ICO, with reasons.

### ICO report contents checklist
- Nature of breach, categories and approximate numbers of individuals and records
- DPO/contact details
- Likely consequences
- Measures taken or proposed, including mitigation

## 6. Playbooks (summary)

| Playbook | Key first steps |
|---|---|
| Isolation failure (cross-tenant/authority) | Disable portal/API for affected scope; query audit for all cross-scope reads; hotfix RLS; regression test before re-enable |
| Compromised user account | Force sign-out; reset; review audit for that user; check MFA logs |
| Compromised engineer/admin credential | Revoke in AWS SSO/GitHub; rotate secrets; review CloudTrail; assume breach until disproved |
| Lost/stolen tablet | Remote sign-out; invalidate sessions; drafts expire within 12 h; record which drafts were on device |
| AI incident | Disable affected AI feature; identify affected AIOutputs; RM reviews and amends records with reasons; inform councils if a pack was shared; evaluation set updated |
| MCP abuse | Disable MCP for tenant or client; revoke tokens; review call log |
| Ransomware / data destruction | Isolate; restore from vault-locked backups; do not pay without board and legal advice |
| Outage during care hours | Status page and RM notification; staff switch to paper fallback forms (BCP, doc 24); upload after restore |

## 7. Communication templates
Prepare in advance: tenant notification, council notification, staff notice, child-friendly explanation (via key worker), status page messages. ⚠ Draft before go-live.

## 8. Testing
Tabletop exercise before go-live (scenario: commissioner isolation failure), then twice a year; one technical restore drill per quarter.

## Open questions

- [ ] Name Incident Lead, deputy and on-call rota for hypercare
- [ ] Agree processor-to-controller notification window in the DPA
- [ ] Status page provider
