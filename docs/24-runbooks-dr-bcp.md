# 24 · Deployment Runbook, Disaster Recovery and Business Continuity

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Owner:** DevOps/security engineer
Targets: availability 99.9% monthly; RPO 15 minutes; RTO 4 hours; maintenance outside 07:00–23:00 UK.

## Part A · Deployment runbook

### A1 Standard release (fortnightly)
1. **Pre-checks:** CI green on `main`; staging E2E passed; AI evaluation passed if prompts/models changed; release notes drafted; migrations reviewed (expand/contract).
2. **Change window:** 23:00–07:00 UK for anything with migration risk; low-risk releases may go any time with blue/green.
3. **Announce** in #releases (and to tenants if user-facing changes or rule pack/framework changes; 5 working days' notice for rule changes).
4. **Approve** production deploy in GitHub Actions (tech lead).
5. **Deploy:** Terraform apply (if infra) → run expand migrations → blue/green ECS deploy → health checks → shift traffic.
6. **Verify:** smoke tests (sign-in, create draft record, view dashboard, play SCORM sample, MCP `list_actions`); error rate and latency in Sentry/CloudWatch for 30 minutes.
7. **Close:** publish release notes; run contract migrations in a later release.

### A2 Rollback
- Automatic on failed health checks; manual: re-point traffic to the previous task set (< 5 minutes).
- Migrations are backward-compatible, so the previous version works with the new schema. Never roll back a migration that dropped data; restore instead (Part B).

### A3 Hotfix
Branch from `main`, single focused fix, expedited review (one reviewer + tech lead), deploy with the same checks, post-incident note.

### A4 Rule pack or framework release
1. RI approves rules and thresholds. 2. Release to staging; run against synthetic data and compare RAG diff. 3. Notify tenant RMs with the change summary. 4. Enable per tenant via flag. 5. Monitor actions created in the first 24 hours.

## Part B · Disaster recovery

### B1 Backups

| Data | Method | Frequency | Retention | Location |
|---|---|---|---|---|
| PostgreSQL | RDS automated backups + PITR | Continuous (5-min log shipping) | 35 days PITR | eu-west-2 |
| PostgreSQL | Snapshot copy to vault-locked backup account | Daily | 35 days daily, 12 months monthly ⚠ | eu-west-2, separate account |
| S3 (files, courses) | Versioning + replication to backup account | Continuous | 90 days versions ⚠ | eu-west-2 |
| Audit store | Object Lock (R2) / append-only table in DB backups | Continuous | Per retention schedule | eu-west-2 |
| Infrastructure | Terraform state (versioned, encrypted) | Every change | Indefinite | eu-west-2 |
| Secrets | Secrets Manager (replicated config documented) | On change | n/a | eu-west-2 |

Cross-region copies are not used because AWS has one UK region (ADR-008). Regional outage is handled by the BCP paper fallback.

### B2 Scenarios and recovery

| Scenario | Detection | Recovery | Target |
|---|---|---|---|
| Single AZ failure | AWS health, alarms | Automatic: Multi-AZ RDS failover, ECS reschedules | Minutes |
| Bad deployment | Health checks, error spike | Rollback (A2) | < 15 min |
| Data corruption / accidental bulk change | Alerts, user report | PITR to new instance just before event; reconcile; switch | RTO 4 h, RPO 15 min |
| Ransomware / account compromise | Alerts, CloudTrail | Incident plan (doc 18); restore from vault-locked account into clean account via Terraform | RTO 4 h (target; test) |
| AWS London regional outage | AWS status | BCP paper fallback; wait for region; no failover region (accepted risk) | Dependent on AWS |
| Bedrock unavailable | AI errors | AI features show "unavailable"; recording and compliance unaffected | n/a |
| WorkOS outage | Sign-in failures | Existing sessions continue; BCP for new sign-ins; vendor escalation | Vendor SLA |

### B3 Restore drill (quarterly)
1. Restore latest snapshot and PITR to a point 1 hour ago in an isolated environment.
2. Run integrity checks: row counts, latest records, audit continuity, RLS policies present.
3. Measure time to usable service. Record RPO/RTO achieved.
4. Destroy environment; log results; fix gaps.

## Part C · Business continuity (care operations)

The platform must never stop a home from recording care or acting on safeguarding concerns.

### C1 Paper fallback
- Each home keeps a **printed continuity pack**: blank forms for daily log, incident, physical intervention, missing episode, MAR, handover, safeguarding concern; current MAR printout; emergency contacts.
- **MAR printout** refreshed weekly and after each prescription change (exported from the platform) ⚠ critical: medication must never depend on availability.
- The RM checks the pack monthly.

### C2 When to switch
- If the platform is unavailable for more than [30] minutes during care hours, or a staff member cannot record a safeguarding concern, switch to paper.
- Status page and SMS to RMs from platform on-call.

### C3 Recovery to digital
- After restoration, staff upload or transcribe paper records within [24] hours, marked "transcribed from paper" with the paper scan attached.
- RM checks completeness; compliance engine recalculates.

### C4 Contacts
| Role | Contact |
|---|---|
| Platform on-call | [phone] |
| Product lead | [phone] |
| Inkfish Care RI | [phone] |
| AWS support (Business tier ⚠) | Console |

## Part D · Monitoring and on-call
- Alerts: availability, error rate, latency, failed nightly compliance run, webhook backlog, DB storage, unusual access patterns, MCP error spikes.
- On-call: hypercare 24/7 for the first 4 weeks after go-live; then business hours plus out-of-hours for Sev 1 ⚠ staffing.
- Paging: [tool], escalation after 10 minutes.

## Open questions

- [ ] AWS support tier
- [ ] Hypercare on-call staffing and out-of-hours model after hypercare
- [ ] Paper fallback threshold and RM sign-off of continuity pack contents
