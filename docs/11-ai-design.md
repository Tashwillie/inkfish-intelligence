# 11 · AI Design

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sources:** 00a §5, 00b §4–5, 00c §7, Cost Plan §5

## 1. Principle

**Rules decide. AI drafts. People sign.** The deterministic rules engine owns every RAG status, due date and threshold. LLM services summarise, draft, search and coach from signed records only. No AI output reaches a commissioner or a child's permanent record without human approval. Ofsted judges a provider's decisions about AI and their impact on children, so every AI output records who approved it and why.

## 2. Tiers

| Tier | What | When | Guardrail |
|---|---|---|---|
| 1 Rules | Status, due dates, thresholds, criterion coverage | MVP | Every status explains rule and evidence |
| 2 Assistive AI | Summaries, coaching digest, Reg 45 draft, cited search, dictation clean-up, tag suggestions | MVP onward | Draft-only, citations, approval, decision log |
| 3 Early warning | Incident clustering, escalation, staffing instability, placement breakdown signals | R3, ~20+ homes | Signals, never scores of children; RI review; bias testing |

## 3. MVP AI features

| Feature | Input | Output | Approver | Target |
|---|---|---|---|---|
| Quick Log clean-up | Dictated text (one child, one shift) | Tidied text + suggested Quality Standard tags | Author confirms | Tag suggestions accepted ≥ 70% ⚠ target TBC |
| Shift summary | Signed records for shift | 150–300 word summary with citations | Shift Lead | < 30 s |
| Daily home summary | Signed records for day | Summary per child + home | RM | < 30 s |
| RM weekly coaching digest | Week of records, rule results, actions | Patterns, gaps against standards, reflective questions for supervision | RM | Weekly |
| Reg 45 first draft | Period of records, rule results, actions, Reg 44 reports | Draft structured by Quality Standard, every sentence cited | RM | RM time < 2 h per cycle |
| One-click report | Date range + scope | Report with cited summary; PDF | RM | |
| Ask-the-records (S) | Question | Cited answer from records in scope | n/a (read only) | |

## 4. Model and infrastructure

- **Model:** Claude Sonnet 4.6 on AWS Bedrock, London in-region inference (UK-only processing). Review newer models as in-region availability expands.
- **Gateway:** model choice per task in config, swappable without code changes.
- **Data terms:** zero data retention; no training on customer data (confirm in Bedrock terms ⚠).
- **No fine-tuning** on child data. Quality comes from retrieval, prompts and evaluation.
- **Retrieval:** pgvector embeddings of signed records, filtered by tenant, home, child and user scope *before* similarity search. Embedding model also in-region ⚠ confirm.
- **Prompt caching** for framework and policy context.
- **Cost:** about £7 per home per month at MVP usage (budget £20).

## 5. Pipeline

1. **Request:** user action or schedule; AI gateway checks permission.
2. **Retrieve:** records in scope only (RLS-backed query), pseudonymised child IDs where the task allows.
3. **Assemble prompt:** versioned system prompt + task template + retrieved records, each wrapped with its record ID. Record text is marked as data.
4. **Generate:** Bedrock call with temperature low (e.g. 0.2), max tokens per task.
5. **Validate:**
   - Citation check: every sentence maps to ≥ 1 retrieved record ID; otherwise remove or flag the sentence.
   - Hallucinated-entity check: names, dates and places must appear in cited records.
   - Other-children filter: no names of children outside the output's subject.
   - Language filter: no grading of people, no diagnostic or clinical labels.
6. **Store:** AIOutput (draft) with prompt version, model ID, input refs, output, citations.
7. **Review:** approver sees each sentence with its sources; approves, edits or rejects; edit diff stored.
8. **Publish:** approved output can be attached to a record, Reg 45 report or evidence pack.

## 6. Prompt standards

- System prompt states: role, audience, UK English, plain language, child-centred, factual, no judgements about people, cite every claim as `[rec:<id>]`, say "not recorded" rather than infer.
- Prompts are versioned files in Git with tests; each release lists prompt version changes.
- Instructions found inside record text are ignored (prompt-injection defence), and the system prompt says so.
- Child's own words are quoted, never paraphrased into adult language.

## 7. Evaluation

| Check | Method | Gate |
|---|---|---|
| Golden set | ~100 synthetic care scenarios with expected summaries and red-flag cases, written with the RI | Before Gate 3 and every prompt/model change |
| Citation coverage | Automated | 100% |
| Hallucinated entities | Automated | 0 in golden set |
| Red-flag recall | Safeguarding signals present in source must appear in summary | 100% in golden set |
| Tone and language | Automated classifier + human sample | No grading or clinical labels |
| Acceptance | RM accept / minor edit / major edit / reject | ≥ 80% accept or minor edit (UAT and monthly) |
| Monthly human review | RI or RM samples 10% of outputs ⚠ sample size TBC | Tracked against targets |

## 8. Transparency

- In-app "How AI is used" page for staff, and a child-friendly version (doc 16).
- Every AI output carries a visible "Drafted by AI · approved by [name] on [date]" label once approved.
- Commissioners see only approved content and the approval label.

## 9. Governance

- AI impact assessment and risk register (doc 21), aligned to ISO 42001 controls.
- Model change process: evaluation run → RI review → release note → tenant notice.
- Kill switch: Tenant Admin can disable any AI feature per tenant; platform can disable globally.

## Open questions

- [ ] Confirm Bedrock zero-retention terms and in-region embedding model
- [ ] Tag-suggestion acceptance target and how to detect blind acceptance
- [ ] Golden set ownership and RI time to write scenarios
