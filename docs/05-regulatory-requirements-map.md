# 05 · Regulatory Requirements Map

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sign-off required:** Responsible Individual (care practice adviser) and legal review
**Sources:** 00b, 00c; Children's Homes (England) Regulations 2015 and the *Guide to the Children's Homes Regulations including the Quality Standards*; SCCIF children's homes (April 2026); Ofsted consultation (July 2026)

> Regulation numbers outside the nine Quality Standards are listed from working knowledge and **must be verified against the current legislation and Guide** before rule packs are built. Items marked ⚠ need checking.

## 1. How the platform maps to regulation

1. Every record is tagged once to one or more **Quality Standards**.
2. **Framework data** maps standards to each framework's evaluation areas and criteria (SCCIF April 2026; draft 2027 model).
3. **Evidence rules** say which record types and fields evidence a criterion, with thresholds.
4. The **compliance engine** runs nightly and on save, producing RAG per home, child and standard with the rule, regulation reference and source records.

A new framework re-maps existing evidence without re-tagging records.

## 2. The nine Quality Standards (Regs 6–14)

| Reg | Quality Standard | Evidence captured | Example rules (MVP) |
|---|---|---|---|
| 6 | Quality and purpose of care | Daily logs against statement of purpose; individual needs met | Each child has a daily log every day; statement of purpose reviewed in date |
| 7 | Children's views, wishes and feelings | Voice-of-the-child records; key work; complaints | Voice-of-the-child entry per child at least weekly (threshold set by RM); complaints acknowledged in time |
| 8 | Education | Attendance, PEP, exclusions | Attendance recorded each school day; PEP review in date |
| 9 | Enjoyment and achievement | Activities, achievements | At least one enjoyment/achievement entry per child per week (threshold set by RM) |
| 10 | Health and well-being | Health appointments, MAR, health assessments | Medication administered as prescribed; missed doses flagged; health assessment in date |
| 11 | Positive relationships | Family time, key relationships, key worker consistency | Contact plan followed; key relationships recorded |
| 12 | Protection of children | Incidents, physical interventions, missing episodes, risk assessments | Risk assessment reviewed in date; restraint debrief within threshold; missing episode return interview recorded |
| 13 | Leadership and management | Supervision, training, staffing, Reg 44/45 | Supervision in date; mandatory training current; Reg 44 report received monthly; Reg 45 review in cycle |
| 14 | Care planning | Placement plan, care plan, reviews | Placement plan agreed within threshold of admission; plans reviewed in date |

## 3. Other regulations with product impact

| Regulation (⚠ verify numbering) | Requirement summary | Product feature |
|---|---|---|
| Reg 16 Statement of purpose | Home works to its statement of purpose | Statement of purpose stored as a resource; alignment checks (R2) |
| Reg 20 Restraint and deprivation of liberty ⚠ | Restraint only when permitted; recorded | Physical intervention record with required fields and debrief |
| Reg 23 Medicines ⚠ | Safe handling and administration of medicines | Digital MAR, PRN protocols, errors and near misses |
| Reg 28 Registered manager ⚠ | RM qualification (Level 5 within the set timescale) | LMS qualification tracking; compliance rule |
| Reg 32 Fitness of workers ⚠ | Workers hold Level 3 Diploma within the set timescale | LMS qualification tracking; compliance rule |
| Reg 33 Employment of staff ⚠ | Supervision, training, staffing | Supervision schedule, training matrix, rota |
| Reg 34 Policies for protection of children ⚠ | Safeguarding, missing children policies | Policy library; missing episode workflow |
| Reg 35 Behaviour management records ⚠ | Records of behaviour management and restraint | Incident and physical intervention records |
| Reg 36 Children's case records ⚠ | Case records kept and retained | Immutable records; retention schedule (doc 19) |
| Reg 37 Other records (Schedule 4) ⚠ | Records about the home kept and retained | Retention schedule |
| Reg 39 Complaints ⚠ | Complaints procedure and records | Complaint record type, timescales |
| Reg 40 Notifications | Notify Ofsted and others of serious events | Notification workflow: incident triggers checklist; record of who was notified and when |
| Reg 44 Independent person visits | Monthly independent visit and report | Reg 44 report tracking; actions from recommendations |
| Reg 45 Review of quality of care | Six-monthly quality review by RM | AI Reg 45 draft by Quality Standard; RM approval |

## 4. SCCIF and the 2027 changes

| Item | Status | Platform response |
|---|---|---|
| SCCIF children's homes guidance updated 1 April 2026 | Current | MVP rule pack v1 maps to it |
| Consultation (7 Jul – 28 Sep 2026): 5-point scale, secure-fit grading, separate grades per area | Ofsted response due early 2027 | Draft pack for proposed 4 evaluation areas ships in MVP |
| Proposed areas: experiences and progress; enduring relationships (new); help and protection; leaders and managers | Proposed | Family time and key relationship record types in MVP; enduring relationships module R2 |
| Report cards may publish staff qualifications, length of stay, turnover, distance from home | Proposed | Fields captured from day one |
| Phasing spring 2027 – spring 2028 | Planned | Framework switch is a data release per tenant |

## 5. Other legal and regulatory obligations

| Obligation | Applies to | Doc |
|---|---|---|
| UK GDPR and Data Protection Act 2018 (special category data, children) | Platform, tenants | 14, 15, 16, 19 |
| ICO Children's Code | Young person-facing features (R2); good practice now | 14, 16 |
| Ofsted's approach to AI: judges provider decisions and impact | AI features | 11, 21 |
| Children's Wellbeing and Schools Act 2026: provider oversight regime | Group oversight (R2) | 00c |
| Accessibility (public sector buyers expect WCAG 2.2 AA) | All UI | 22 |
| Cyber Essentials Plus (go-live blocker); DSPT (recommended) | Platform | 17 |

## 6. Rule pack governance

- Each rule: ID, description, regulation reference, framework version, thresholds, owner, tests.
- Rules and thresholds approved by the RI before activation (Gate 2) and by each tenant's RM before use.
- Change process: ADR or change note → tests → RI approval → release notes → tenant notification.

## Open questions

- [ ] Verify every ⚠ regulation number and summary against the Guide
- [ ] Agree default thresholds (voice of the child frequency, enjoyment entries, debrief timescales) with the RI
- [ ] Confirm which Reg 40 events trigger notifications and to whom (Ofsted, placing authority, police, others)
