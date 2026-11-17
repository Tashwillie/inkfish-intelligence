# 15 · Data Processing Agreement and Council Data Sharing Agreement

**Status:** Draft heads of terms v0.1 for legal drafting · **Date:** 30 October 2026
These are structured outlines, not executable contracts. A solicitor must draft the final agreements.

---

## Part A · Data Processing Agreement (UK GDPR Article 28)

**Parties:** Inkfish Care [legal entity] (Controller) and Inkfish Intelligence [legal entity] (Processor). The same template is used for every future tenant.

### A1 Subject matter and duration
Processing of personal data to provide the Inkfish Intelligence platform under the licence agreement, for the term of that agreement plus the return/deletion period.

### A2 Nature and purpose
Hosting, storage, retrieval, compliance checking, AI-assisted drafting, evidence pack sharing, learning management, support, as described in the DPIA (doc 14).

### A3 Data and subjects
Children in placement, family and significant others, staff, commissioner users. Special category and possible criminal offence data (see DPIA Step 2).

### A4 Processor obligations (Art 28(3))
| Clause | Obligation |
|---|---|
| Instructions | Process only on documented instructions (this DPA, platform configuration, support tickets); tell the controller if an instruction appears unlawful |
| Confidentiality | Staff and contractors bound by confidentiality; access on need-to-know; break-glass access needs tenant approval and is logged |
| Security | Art 32 measures as in Schedule 2 (doc 17), including CE+, encryption, MFA, RLS, audit, pen testing |
| Sub-processors | General written authorisation for the list in Schedule 3; 30 days' notice of changes with right to object; flow-down terms |
| Data subject rights | Tools for export, amendment and restriction; assistance within [5] working days ⚠ |
| Breach | Notify the controller without undue delay and within [24] hours of becoming aware ⚠, with the information needed for the controller's 72-hour ICO report |
| DPIA support | Assist with DPIAs and prior consultation |
| Return / deletion | At end of contract, export in a documented format, then delete within [90] days unless law requires retention; certify deletion ⚠ given statutory care-record retention, agree handover not deletion |
| Audit | Provide information to show compliance; allow audits with reasonable notice (or accept certifications/pen test summaries) |
| Location | All processing in the UK; no transfers without prior written consent |
| AI | No training of models on controller data; AI providers under zero-retention terms; AI features can be disabled by the controller |

### A5 Schedules
1. Processing details (from DPIA Step 2)
2. Technical and organisational measures (doc 17 summary)
3. Approved sub-processors:

| Sub-processor | Service | Location | Status |
|---|---|---|---|
| Amazon Web Services | Hosting, storage, Bedrock AI | UK (eu-west-2) | To confirm |
| WorkOS | Identity, MFA, SSO | ⚠ confirm | To confirm |
| [Email/SMS provider] | Notifications | ⚠ choose UK/EU provider | To confirm |
| Sentry | Error monitoring (scrubbed) | ⚠ confirm EU/UK hosting | To confirm |
| Make.com | Webhook automation (IDs only) | ⚠ confirm | To confirm |

---

## Part B · Council Data Sharing Agreement (controller to controller)

**Parties:** Inkfish Care (provider) and [Placing Local Authority]. Inkfish Intelligence is processor for Inkfish Care, not a party (or a named processor in a schedule).
**Gate:** No commissioner portal account is created until this agreement is signed.

### B1 Purpose
Allow the placing authority to view RM-approved evidence about children it has placed with the provider, to support its duties as corporate parent, placement monitoring and care planning.

### B2 Data shared
Per-child evidence packs: outcomes, incidents summary, education, health summary, voice of the child, and AI-drafted summaries **only after RM approval**. No raw daily logs by default. No data about children placed by other authorities.

### B3 Lawful basis
Provider: Art 6(1)(c)/(e) and Art 9(2)(h), Sch 1 para 18 ⚠ confirm. Authority: its statutory functions under the Children Act 1989 ⚠ authority to confirm.

### B4 Access and security
- Named users only, provisioned by the provider on the authority's request; authority SSO federation optional.
- MFA required; access limited to children the authority placed; every view audited and available to the authority on request.
- Users must not download packs to unmanaged devices ⚠ technical control: watermarking and download logging.
- Authority notifies the provider of leavers within [2] working days.

### B5 Responsibilities
| Topic | Provider | Authority |
|---|---|---|
| Accuracy | Approves packs before sharing | Raises queries via request thread |
| Subject access | Handles requests for its records | Handles requests for its records; coordinates where both hold data |
| Breach | Notifies authority within [24] hours of a breach affecting its children | Notifies provider of breaches on its side |
| Retention | Per provider schedule | Per authority's own schedule for any copies |

### B6 Review and termination
Reviewed annually or when the placement ends. On placement end, access to that child is removed within [5] working days; the audit trail is retained.

### B7 Template schedules
1. Named contacts (provider DPO, authority IG lead)
2. User list and roles
3. Evidence pack contents
4. Security requirements

## Open questions

- [ ] All bracketed timescales and figures to be agreed with legal
- [ ] Whether Inkfish Intelligence signs the council DSA as named processor
- [ ] First authority to sign (PRD mentions Dudley commissioners)
- [ ] Watermarking and download controls for evidence packs
