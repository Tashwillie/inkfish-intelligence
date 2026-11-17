# 10 · Integration Specifications

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sources:** 00a §8, 00b §6, 00c §8

## 1. Patterns

| Pattern | Use |
|---|---|
| Public REST API | Any system reading or writing (drafts only for records) |
| Outbound webhooks | Push events to Make.com, Teams, partner systems |
| Connector framework | Standard interface per system: `auth`, `pull`, `push`, `map`, `healthCheck`; field mapping config per tenant; sync state in `ExternalRef` |
| CSV / SFTP | Onboarding and systems without APIs; validation report before write |
| SSO | SAML/OIDC via WorkOS; Entra ID for Inkfish |
| MCP | AI assistants (doc 09) |

**Canonical model rule:** every connector maps into the Intelligence data model. Nothing downstream depends on a vendor's field names. MVP ships the foundations; for low volumes Make.com consumes the API and webhooks instead of custom connectors.

## 2. Integration register

| # | System | Direction | Purpose | Method | Release |
|---|---|---|---|---|---|
| I1 | Microsoft Entra ID | In | Staff SSO; groups → roles | OIDC via WorkOS | MVP |
| I2 | Microsoft 365 (Outlook, Teams) | Out | Notifications, RM digest delivery | Email provider; Teams via webhook/Make.com | MVP |
| I3 | Zoho People / Teamtailor | In | Staff records, start dates, DBS dates, onboarding | CSV in MVP; Make.com → API; native connector R2 | MVP (CSV/Make) |
| I4 | Zoho CRM | Both | Referrals and placements from the commissioner referral pipeline | Make.com ↔ API/webhooks | MVP |
| I5 | Rota / timesheet tool | In | Who was on shift | CSV | MVP; API R2 |
| I6 | SCORM course vendors | In | Course packages | SCORM 1.2/2004 zip upload | MVP |
| I7 | External training providers (L3/L5) | In | Qualification evidence | Upload / CSV | MVP |
| I8 | Email and SMS provider | Out | Alerts, digests, reminders | Transactional provider API | MVP |
| I9 | Council users | Out | Evidence packs | Commissioner portal | MVP; council API R3 |
| I10 | Incumbent care systems (e.g. Clearcare) | In | Import history; sync for Intelligence-tier tenants | Connector | R2 |
| I11 | Pharmacy / e-prescribing | In | Prescriptions to e-MAR | Connector | R2 |
| I12 | xAPI / LRS | Both | Learning statements | xAPI | R2 |
| I13 | Accounting (Xero / Zoho Books) | Out | Placement fees, invoicing | Connector | R3 |
| I14 | Zoho Sign | Both | Signed plans and agreements | Connector | Phase 2 |

## 3. MVP specifications

### I1 · Entra ID SSO
- **Flow:** OIDC authorisation code via WorkOS; MFA enforced by Entra Conditional Access *and* WorkOS policy.
- **Mapping:** Entra group → role + home (`IF-RSW-CompassHouse` → RSW, Compass House). Mapping table owned by Tenant Admin.
- **Joiners/leavers:** MVP manual via admin + CSV; SCIM directory sync R2. Leaver must lose access same day (Tenant Admin checklist).

### I3 · Staff data (Zoho People / Teamtailor)
- **MVP:** CSV export → `POST /imports` (type `staff`) → validation report → confirm.
- **Fields:** external_id, first_name, last_name, email, role, home, start_date, leave_date, dbs_issue_date, dbs_update_service (Y/N), qualifications.
- **Make.com option:** Teamtailor hire webhook → Make scenario → `POST /staff` draft → Tenant Admin confirms.
- **Errors:** rows with unknown home or role are rejected with a reason; nothing partial is written.

### I4 · Zoho CRM referrals
- **Trigger:** Referral reaches "Placement agreed" in Zoho CRM → Make.com → `POST /children` (draft) + `POST /placements` (draft) → RM completes admission in app.
- **Back-sync:** `record.signed` of admission type → Make.com updates CRM deal stage.
- **Minimise:** only placement fields needed for admission cross the boundary; referral documents stay in Zoho until admission.

### I6 · SCORM packages
- **Accepted:** SCORM 1.2 and SCORM 2004 (2nd–4th editions) zip with `imsmanifest.xml` at root.
- **Validation:** manifest parses; launch file exists; size limit ⚠ TBC (e.g. 500 MB); no executable content outside the package; virus scan.
- **Runtime:** scorm-again in a sandboxed iframe; CMI commits to the Learning API on `Commit`/`Terminate` and periodically; bookmark via `cmi.location` / `cmi.core.lesson_location`.
- **Conformance test set:** at least one vendor 1.2 course, one 2004 course, plus ADL sample packages. Rustici Engine is the fallback if gaps appear.

### I8 · Notifications
- Templates for: safeguarding alert, action assigned, overdue item, training due, digest ready, evidence pack request.
- No child names in email or SMS bodies: use "A new action needs your attention" + link (sign-in required).

## 4. Webhook consumers (Make.com)

| Scenario | Event | Action |
|---|---|---|
| Teams alert to RM channel | `rule.status_changed` (to red) | Post card with home + link (no child names) |
| Training reminder | `staff.training_expiring` | Email staff member and RM |
| CRM update | `record.signed` (admission) | Update Zoho CRM deal |

Make.com is a sub-processor for any data in webhook payloads. Payloads carry IDs only, so the scenario must call the API for details, which keeps child data out of Make.com.

## 5. Integration testing

- Contract tests against the OpenAPI spec for each consumer.
- Webhook signature verification sample code (TypeScript, Python) in developer docs.
- Sandbox tenant with synthetic data for partners (R2).

## Open questions

- [ ] Confirm Entra group naming and role mapping with Inkfish IT
- [ ] Teamtailor vs Zoho People as the staff source of truth
- [ ] SCORM package size limit and the starter course library vendor
- [ ] Make.com data processing terms and region
