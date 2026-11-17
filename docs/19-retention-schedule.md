# 19 · Data Retention Schedule

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sign-off:** Controller (Inkfish Care) with legal advice
**Important:** periods marked ⚠ are commonly cited but **must be verified** against the Children's Homes (England) Regulations 2015 (records provisions and Schedule 4), the Guide to the Regulations, and current legal advice before configuration. The platform makes every period configurable per tenant and supports legal hold.

## 1. Principles
- Keep care records as long as the law requires, because care-experienced adults may need them later.
- Keep other data only as long as needed; minimise.
- Signed records are never edited or deleted by users. Retention expiry triggers a review queue, not automatic deletion.
- Legal hold (litigation, inquiry, investigation, Ofsted direction) suspends all disposal for the scope.
- Disposal is logged (what, when, by whom, authority) and certified.

## 2. Schedule

| Record class | Examples | Proposed retention | Trigger | Basis / note |
|---|---|---|---|---|
| Children's case records | Daily logs, incidents, physical interventions, missing episodes, health, education, plans, chronology, voice of the child | Until the child's **75th birthday**, or 15 years after death if the child dies before 18 ⚠ | Date of birth | Children's Homes Regs case-record provisions ⚠ verify |
| Medication records (MAR) | Administration, PRN, errors | As case records ⚠ | DOB | Part of case record ⚠ verify |
| Other records about the home (Schedule 4 type) | Statement of purpose versions, complaints, notifications, restraint records summary, menus, fire drills, Reg 44 and Reg 45 reports | **15 years** from date of last entry ⚠ | Last entry | Schedule 4 provisions ⚠ verify |
| Staff records | Profile, employment, DBS issue dates, supervision, qualifications | [15 years] after employment ends ⚠ | Leave date | Verify against Regs and employment law advice |
| Training records | Course attempts, certificates, scores | With staff record | Leave date | |
| Rota / shift data | Who was on shift | [15 years] ⚠ (supports record attribution) | Last entry | Verify |
| AI outputs (approved) | Summaries attached to records, Reg 45 drafts | With the record they attach to | Parent record | Part of the record |
| AI outputs (rejected / unused drafts) | Drafts not approved | [12 months] then delete | Creation | Minimisation; keep decision log metadata longer |
| AI decision log metadata | Prompt version, model, approver, edit diff | With the parent record, or [6 years] for unattached ⚠ | Creation | Accountability to Ofsted |
| Evidence packs | Approved packs shared with councils | As case records | DOB | |
| Commissioner requests | Request threads | As case records | DOB | |
| Audit events (child data access) | Every read/write | As the related case record ⚠ (minimum [6 years]) | Event | Accountability; storage cost to review |
| Audit events (non-child) | Admin actions, sign-ins | [2 years] | Event | Security investigation window |
| Application logs | Errors, traces (no child content) | [90 days] | Event | Operational |
| Offline drafts on devices | Unsynced drafts | 12 hours max | Creation | Security |
| Dictation audio | Raw audio | Delete immediately after transcription ⚠ confirm | Transcription | Minimisation |
| Commissioner accounts | User profile | Access period + [12 months] | Access removed | |
| Backups | Database snapshots | [35 days] PITR; monthly snapshots [12 months] ⚠ | Snapshot | Backups age out; disposal from backups follows naturally |
| Tenant exit | All tenant data | Exported and handed to the controller (statutory retention continues with them); deleted from platform within [90] days of confirmed handover | Contract end | DPA term |

## 3. Platform implementation
- `retention_class` on every record type; `retention_until` computed (e.g. from DOB).
- Nightly job builds a disposal review queue for the Tenant Admin and DPO; nothing is deleted without approval.
- Legal hold flag at tenant, home or child level.
- Disposal certificate generated per batch.

## 4. Subject access and erasure
- Erasure requests for care records are normally refused because of the legal obligation to retain; the reason is recorded and the individual told.
- Rectification is done by amendment with reason; the original is kept.

## Open questions

- [ ] Verify every ⚠ period with legal; confirm whether Inkfish Care's existing records policy differs
- [ ] Audit log retention vs storage cost at scale (S3 Object Lock tiers)
- [ ] Where historic paper records imported at go-live take their retention trigger from
