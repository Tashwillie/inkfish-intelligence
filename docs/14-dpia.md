# 14 · Data Protection Impact Assessment (DPIA)

**Processing:** Inkfish Intelligence platform (MVP), first deployment at Inkfish Care, Compass House
**Controller:** Inkfish Care [legal entity name, ICO registration no.] · **Processor:** Inkfish Intelligence [legal entity name, ICO registration no.]
**Status:** Draft v0.1 for legal review · **Date:** 30 October 2026 · **Go-live blocker:** must be signed off before any child's data is entered
Structure follows the ICO DPIA template. Legal bases below are proposals for the data protection specialist (budgeted £5,000) to confirm.

## Step 1 · Need for a DPIA

A DPIA is required. The processing involves special category data about children who are looked after, a vulnerable group; systematic monitoring of care; innovative technology (AI); and data shared with third parties (placing authorities). These match ICO high-risk indicators.

## Step 2 · Description of processing

### Nature
- **Collection:** Staff record daily care on tablets and laptops; staff and training data imported by CSV; SCORM courses record learner progress; dictation is captured as audio and transcribed ⚠ confirm whether audio is stored or discarded after transcription.
- **Storage:** AWS eu-west-2 (London): PostgreSQL (RDS), S3; offline drafts on devices in encrypted browser storage for up to 12 hours.
- **Use:** Care recording; daily compliance checks (deterministic rules); AI-drafted summaries and Reg 45 reports from signed records, reviewed by the RM; evidence packs for placing authorities; workforce compliance; training.
- **Sharing:** Placing authority users see RM-approved evidence packs for children they placed. Sub-processors: AWS (hosting, Bedrock AI), WorkOS (identity), email/SMS provider, Sentry (errors, scrubbed), Make.com (IDs-only webhooks) ⚠ confirm list.
- **Deletion:** Records cannot be deleted by users; retention per doc 19; legal hold supported.

### Scope
| Data subjects | Data |
|---|---|
| Children in placement (1–2 per home at MVP) | Identity, DOB, legal status, placement details, care/placement plans, risk assessments, behaviour support plans, daily logs, incidents, physical interventions, missing episodes, health appointments and medication, education, complaints, wishes and feelings, family and relationships |
| Family members and other people important to the child | Names, relationship, contact arrangements, notes in records |
| Staff | Identity, role, contact, DBS issue dates, qualifications, training records, supervision notes, rota, leave |
| Commissioner users | Name, email, authority, activity |

**Special category data:** health (physical and mental), possibly ethnicity, religion, sexual orientation where relevant to care. **Criminal offence data:** possible (police involvement, missing episodes, offences); Article 10 conditions needed.
**Volume (MVP):** 1 home, up to 2 children, about 10–15 staff ⚠ confirm. Design target 500 homes.
**Retention:** statutory children's records rules (doc 19).

### Context
- Children have no meaningful choice about the processing; relationship is one of care and power imbalance.
- Children and families would expect records to be kept and shared with their social worker; they may not expect AI drafting. Transparency is needed (doc 16).
- Novel elements: AI drafting, MCP access from staff AI assistants.
- Relevant codes: ICO Children's Code (for any child-facing features, R2), Ofsted guidance on AI.

### Purposes
Meet statutory duties under the Children's Homes (England) Regulations 2015 (records, quality review, notifications); provide safe, good-quality care; evidence quality to Ofsted and placing authorities; manage a safe workforce.

## Step 3 · Consultation

| Who | How | When |
|---|---|---|
| RI and RM (Compass House) | Workshops on forms, rules, AI outputs | Phase 1–2 |
| Support workers | Co-design sessions | Phase 1 |
| Young people | Age-appropriate consultation on voice-of-the-child features and AI transparency ⚠ plan with RI | Before go-live where possible; required before R2 young person app |
| Placing authority (first council) | Data sharing agreement negotiation | Before portal access |
| DPO / data protection specialist | Review of this DPIA | Gate 1 |
| Security | Threat model and pen test | Phase 1 and 4 |

## Step 4 · Necessity and proportionality

### Lawful basis (proposed, for legal confirmation)
| Processing | Article 6 | Article 9 / DPA 2018 Sch 1 |
|---|---|---|
| Children's care records | 6(1)(c) legal obligation (Children's Homes Regs 2015 record-keeping) | 9(2)(h) health or social care + Sch 1 Pt 1 para 2; safeguarding of children Sch 1 Pt 2 para 18 |
| Sharing evidence with placing authority | 6(1)(c) / 6(1)(e) where acting under contract with LA ⚠ | 9(2)(h); para 18 safeguarding |
| Staff records and training | 6(1)(b) contract; 6(1)(c) legal obligation (safer recruitment, DBS) | 9(2)(b) employment + Sch 1 Pt 1 para 1 |
| AI drafting from records | Same basis as the underlying record (compatible purpose) ⚠ confirm | Same |
| Criminal offence data | — | Art 10 + Sch 1 condition (e.g. para 18) ⚠ confirm |

An Appropriate Policy Document is required for Sch 1 conditions (controller).

### Minimisation and accuracy
- Structured forms collect only fields needed for regulation and care; free text guided by prompts.
- AI prompts use pseudonymised child IDs where the task allows; only records in scope are retrieved.
- Webhooks carry IDs only; notifications contain no child names.
- Signed records immutable; amendments versioned with reasons (accuracy and audit).
- DBS: store issue date and update-service status, not certificate details ⚠ confirm.

### Rights
- Subject access: export of a child's record per request, with third-party redaction workflow.
- Rectification: amendment with reason (original retained, as required for care records).
- Erasure: generally overridden by statutory retention; assessed case by case.
- Objection to AI drafting: tenant can disable AI features; human always decides.
- Information: privacy notices for staff, children (child-friendly) and commissioners (doc 16).

### Processors and transfers
- All processing and AI inference in the UK (eu-west-2). Sub-processors under contract; UK residency confirmed for each ⚠ WorkOS, email/SMS provider, Sentry, Make.com need checking.
- No international transfers intended; any exception needs a transfer risk assessment.

## Step 5 · Risks

Likelihood: remote / possible / probable. Severity: minimal / significant / severe.

| # | Risk to individuals | Likelihood | Severity | Overall |
|---|---|---|---|---|
| R1 | Unauthorised access to a child's record (breach, compromised account) | Possible | Severe | High |
| R2 | Commissioner sees a child they did not place (isolation failure) | Possible | Severe | High |
| R3 | AI produces inaccurate or misleading content that enters a child's record or reaches a council | Possible | Severe | High |
| R4 | AI or prompt injection leaks another child's data into an output | Remote | Severe | Medium |
| R5 | Over-collection or inappropriate free-text content | Probable | Significant | Medium |
| R6 | Data lost or unavailable when needed for safeguarding | Remote | Severe | Medium |
| R7 | Children not informed about AI use; loss of trust | Possible | Significant | Medium |
| R8 | MCP client (third-party AI assistant) retains or misuses data returned to it | Possible | Significant | Medium |
| R9 | Staff monitoring perceived as performance surveillance | Possible | Significant | Medium |
| R10 | Device loss with offline drafts | Possible | Significant | Medium |

## Step 6 · Measures

| Risk | Measures | Residual |
|---|---|---|
| R1 | MFA for all; RLS; least privilege; encryption at rest and column-level; WAF; CE+; CREST pen test; audit of every read; break-glass with approval | Low |
| R2 | RLS on placing authority + approved packs only; automated isolation tests (go-live blocker); DSA before access; view audit | Low |
| R3 | Draft-only; 100% citation; RM approval; evaluation set; decision log; no grading or clinical language | Low |
| R4 | Retrieval filtered by scope before search; record text treated as data; other-children output filter; evaluation | Low |
| R5 | Structured forms; in-form guidance; RM review; training | Medium (accepted) |
| R6 | Multi-AZ; PITR; RPO 15 min / RTO 4 h; tested restore; paper fallback in BCP | Low |
| R7 | Child-friendly privacy notice and AI transparency page; key-worker explanation; consultation | Low |
| R8 | MCP read/draft only; minimised responses; tenant allow-list of approved clients; guidance that only enterprise AI assistants with no-training terms may be used ⚠ policy decision | Medium (decision needed) |
| R9 | No staff grading or scores; supervision use governed by policy; staff privacy notice | Low |
| R10 | Encrypted IndexedDB; 12-hour draft expiry; session timeout; remote sign-out; device MDM ⚠ | Low–Medium |

## Step 7 · Sign-off

| Item | Name / date | Notes |
|---|---|---|
| Measures approved by | [Inkfish Care RI / controller representative] | |
| Residual risks approved by | [Controller] | If any high residual risk remains, consult the ICO before processing |
| DPO / specialist advice | [Name] | |
| DPO advice accepted or overruled | | Reasons if overruled |
| Consultation responses reviewed | | |
| Review date | 6 months after go-live, or before R2 young person app, or any major change | |

## Open questions

- [ ] Confirm all lawful bases and the Appropriate Policy Document (controller)
- [ ] Dictation audio: stored or discarded?
- [ ] Policy on which MCP clients are allowed (enterprise-only with no-training terms?)
- [ ] Device management for shared tablets
- [ ] Sub-processor UK residency confirmations
