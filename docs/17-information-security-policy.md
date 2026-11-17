# 17 · Information Security and Access Control Policy

**Organisation:** Inkfish Intelligence [legal entity] · **Owner:** Product and technical lead (interim Information Security Officer) ⚠ name formally
**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Review:** annually and after any major incident
Aligned to Cyber Essentials Plus now and ISO 27001 (Year 1 target). Becomes the basis of the ISMS.

## 1. Purpose and scope
Protect the confidentiality, integrity and availability of the platform and the data of looked-after children, staff and partners. Applies to all employees, contractors, systems, environments and suppliers of Inkfish Intelligence.

## 2. Roles

| Role | Responsibility |
|---|---|
| Board | Approves policy and risk appetite |
| Information Security Officer (ISO) | Owns this policy, risk register, incident response, supplier security |
| DPO / data protection specialist | Advises on data protection; DPIA review |
| Engineering leads | Secure development, code review, access reviews for their areas |
| All staff and contractors | Follow this policy; report incidents immediately |

## 3. Go-live security blockers (no child data until all done)

- [ ] Cyber Essentials Plus certified
- [ ] CREST-accredited web app, API and MCP pen test passed; criticals and highs fixed and retested
- [ ] DPIA and AI impact assessment signed; DPA with Inkfish Care in place
- [ ] Data sharing agreement with each placing authority before portal access
- [ ] UK residency confirmed for database, files, backups and AI inference
- [ ] Encryption in transit and at rest; column-level encryption for sensitive child fields
- [ ] MFA enforced for every user; RLS tested for tenant and authority isolation
- [ ] Immutable audit of every read and write of child data, including MCP calls
- [ ] Backup restore tested (RPO 15 min, RTO 4 h)
- [ ] Incident response and breach runbook rehearsed (doc 18)

**Recommended, not blocking:** DSPT submission (councils often ask). ISO 27001 in Year 1; ISO 42001 in R3.

## 4. Access control

| Principle | Rule |
|---|---|
| Least privilege | Access granted per role and scope (tenant, home, authority); default deny |
| MFA | Required for every user of the platform and every admin console (AWS, GitHub, WorkOS, Sentry) |
| Identity | Platform users via WorkOS; Inkfish staff via Entra ID SSO; engineers via AWS SSO with short-lived credentials |
| Joiners | Access requested by line manager, approved by Tenant Admin (platform) or ISO (infrastructure) |
| Movers | Roles reviewed on change of role or home |
| Leavers | Access revoked same working day; contractor offboarding checklist |
| Reviews | Quarterly access review of all privileged and platform roles; recorded |
| Production access | No standing access to production data; break-glass with reason, tenant approval for child data, time-limited, logged and reviewed within 2 working days |
| Service accounts | Unique, least privilege, secrets in AWS Secrets Manager, rotated at least annually |
| Sessions | Idle timeout [15] minutes on shared tablets, [30] minutes elsewhere ⚠ agree with RM |
| Commissioner access | Only after signed DSA; only placed children; approved packs only |

## 5. Data protection controls

- Classification: **Restricted** (child records, staff supervision), **Confidential** (staff data, business data), **Internal**, **Public**.
- Encryption: TLS 1.2+ in transit; KMS at rest; per-tenant keys for files; column-level encryption for child identifiers.
- No production data in dev or staging; synthetic data only.
- Logs never contain child content; error reporting scrubbed.
- Data residency: UK only, unless a documented DPIA exception.

## 6. Secure development
See doc 13. Mandatory: code review (two reviewers for security-sensitive paths), SAST, dependency and container scanning, secret scanning, IaC with drift detection, threat model updates (doc 20) for new features.

## 7. Infrastructure and operations

- Separate AWS accounts per environment; vault-locked backup account.
- WAF on public endpoints; private subnets for data stores; security groups default deny.
- Patching: managed services (Fargate, RDS) on automatic minor updates; container base images rebuilt weekly; critical CVEs patched within 14 days (CE requirement) and sooner where exploitable.
- Logging: CloudTrail, VPC flow logs, application audit; retained per schedule; alerting on anomalous access.
- Malware protection on uploaded files (SCORM packages, documents).

## 8. Endpoint and people security

- Company-managed or hardened devices for anyone with production or code access; full-disk encryption; screen lock; supported OS.
- Security and data protection training at onboarding and annually (delivered through our own LMS).
- Background checks for staff with access to child data: enhanced DBS where required ⚠ confirm with legal.
- Acceptable use: no child data on personal devices, personal email, or unapproved AI tools.

## 9. Supplier security
Due diligence before onboarding (security posture, data location, certifications); DPA with Article 28 terms; annual review; sub-processor list published to tenants.

## 10. AI-specific controls
Model and prompt changes follow the AI change process (doc 11). Approved MCP clients only (tenant allow-list). AI providers on zero-retention, no-training terms.

## 11. Incident management
All suspected incidents reported immediately to the ISO. Procedure in doc 18.

## 12. Compliance and exceptions
Exceptions need a written risk acceptance by the ISO with an expiry date, logged in the risk register. Breaches of policy may lead to disciplinary action or contract termination.

## Open questions

- [ ] Formally appoint ISO and DPO (or DPO service)
- [ ] Session timeout values with Compass House RM
- [ ] DBS requirement for engineers with break-glass access
