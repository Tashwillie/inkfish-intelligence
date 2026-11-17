# 21 · AI Impact Assessment and Model Card

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Go-live blocker:** signed alongside the DPIA
Aligned to ISO/IEC 42001 controls (impact assessment, risk register, change process). Reviewed at every model or prompt change and at least every 6 months.

## Part A · Impact assessment

### A1 System description
Assistive AI in Inkfish Intelligence drafts shift and daily summaries, a weekly RM coaching digest and Reg 45 sections; tidies dictated notes and suggests Quality Standard tags; answers questions with citations. It uses Claude Sonnet 4.6 on AWS Bedrock (London in-region) over signed records retrieved within the user's permissions. Compliance status is decided by deterministic rules, not AI.

### A2 Intended use and users
- **Users:** RSWs (dictation, tags), Shift Leads (shift summaries), RMs and RIs (summaries, digest, Reg 45, reports).
- **Affected people:** children in placement (subjects of records), staff (authors), commissioners (readers of approved packs).
- **Intended benefit:** less admin time (Reg 45 under 2 hours), better pattern-spotting, more time with children.

### A3 Out of scope / prohibited uses
- Deciding compliance status, risk levels or placement decisions
- Grading, scoring or ranking children, staff or homes
- Diagnosis or clinical judgement
- Writing to a child's record or sharing with a council without human approval
- Predicting Ofsted grades
- Training or fine-tuning models on child data

### A4 Stakeholder impacts

| Stakeholder | Potential benefit | Potential harm | Mitigation |
|---|---|---|---|
| Children | Richer, timelier understanding of their needs; their voice surfaced | Inaccurate statements about them; adult reframing of their words; loss of trust | Citations; quote child's own words; RM approval; transparency page; consultation |
| Staff | Less writing time; coaching prompts | Feeling surveilled; over-reliance; deskilling | No staff scores; digest framed as reflective questions; training on reviewing AI output |
| RMs | Faster Reg 45 and reports | Automation bias (approving without reading) | Sentence-level sources; approval UI requires viewing; sample audits; acceptance metrics |
| Commissioners | Clear, timely evidence | Over-trusting AI text | Only approved content; approval label; underlying records available on request |
| Provider | Inspection readiness | Ofsted challenge to AI use | Decision log shows human decisions and reasons |

### A5 Fairness and bias
- Risk: language models may describe behaviour differently depending on cultural, ethnic or gender cues in records, or amplify negative framing.
- Measures: evaluation set includes diverse scenarios; tone checks for stigmatising language; RI review of samples; no protected characteristics used in prompts unless essential to the task; R3 early warning requires formal bias testing before use.

### A6 Transparency and contestability
- In-app AI transparency page; child-friendly explanation (doc 16).
- Any person can ask for an AI-drafted statement to be reviewed; RM amends the record with reasons.
- Decision log available to Ofsted on request.

### A7 Human oversight
- Draft-by-default; named approver; edits captured.
- Kill switch per feature per tenant.
- Monthly human review sample by RI or RM.

### A8 Risk register

| ID | Risk | L | I | Controls | Owner | Residual |
|---|---|---|---|---|---|---|
| AI-1 | Hallucinated fact approved into record | 2 | 3 | Citation and entity checks; approval UI; evaluation | AI engineer / RM | Low–Medium |
| AI-2 | Safeguarding signal omitted from summary | 2 | 3 | Red-flag recall tests at 100%; summaries link to full records; rules engine alerts independent of AI | AI engineer / RI | Low |
| AI-3 | Other child's data in output | 1 | 3 | Scope-filtered retrieval; output filter | AI engineer | Low |
| AI-4 | Prompt injection via record text | 2 | 2 | Data marking; system prompt; tests | AI engineer | Low |
| AI-5 | Automation bias by approvers | 3 | 2 | UI design; training; sampling; edit-rate monitoring | Product lead | Medium |
| AI-6 | Stigmatising or adultified language about children | 2 | 2 | Tone checks; quote child's words; RI review | RI | Low |
| AI-7 | Model change alters behaviour silently | 2 | 2 | Pinned model version; evaluation before switch; change process | AI engineer | Low |
| AI-8 | Data residency breach via model routing | 1 | 3 | In-region endpoint only; config tests | DevOps | Low |

### A9 Sign-off
| Role | Name | Date |
|---|---|---|
| Product and technical lead | | |
| RI (care practice) | | |
| DPO / specialist | | |

---

## Part B · Model card

| Field | Value |
|---|---|
| Model | Anthropic Claude Sonnet 4.6 via AWS Bedrock |
| Region | eu-west-2 (London), in-region inference |
| Version pinning | Specific model ID pinned per release ⚠ record exact ID at Gate 3 |
| Data use terms | No training on customer data; zero data retention ⚠ confirm in contract |
| Fine-tuning | None |
| Retrieval | pgvector over signed records in user scope; embedding model ⚠ confirm in-region |
| Prompts | Versioned in Git (`intelligence-ai/prompts`), each with tests |
| Tasks | Dictation clean-up, tag suggestion, shift/daily summary, coaching digest, Reg 45 section, report summary, cited Q&A |
| Known limitations | May miss implicit context; may over-generalise across days; can misread sarcasm or slang in a child's words; not a clinical tool |
| Evaluation | Golden set (~100 synthetic scenarios); citation coverage 100%; hallucinated entities 0; red-flag recall 100%; acceptance ≥ 80% (accept or minor edit) |
| Monitoring | Acceptance and edit rates per feature; monthly sample review; latency and cost per home |
| Contact | [AI owner email] |

## Open questions

- [ ] Exact pinned model ID and Bedrock data terms
- [ ] Approver UI design to reduce automation bias (needs designer input)
- [ ] Young people's consultation on AI use before go-live
