# 01 · Vision and Business Case

**Product:** Inkfish Intelligence · **Owner:** Product Lead (Tash) · **Status:** Draft v0.1 · **Date:** 30 October 2026
**Sources:** 00a PRD & Architecture, 00b MVP Specification, 00c Full System Specification, Cost Plan (claude.ai doc), MVP Pitch deck

## 1. Vision

Inkfish Intelligence is the quality operating system for children's residential care. It records daily care, checks it against Ofsted's framework every day, gives groups and commissioners live evidence, and over time turns patterns across homes into early warnings.

**Promise:** One home. Every day. Inspection-ready.
**Brand lines:** Built in our homes · Checked every day · Shared with councils.

## 2. Problem

- Homes are judged on a two-day inspection, while quality problems build up daily in logs nobody reads together.
- Registered Managers (RMs) have no single view of compliance and rebuild evidence by hand in spreadsheets for Reg 45 reviews and inspections.
- Commissioners receive monthly PDFs rather than live evidence about the children they place.
- Ofsted is rewriting the inspection model: a 5-point scale, "secure fit" grading where every criterion must be evidenced, and a new enduring-relationships evaluation area, phased in from spring 2027 to spring 2028. Recording tools that store free text cannot show criterion-level evidence.
- The Children's Wellbeing and Schools Act 2026 adds a provider oversight regime, so groups must evidence quality across homes, not only within one.

## 3. Solution

One loop: **Record → Tag → Check → Draft → Approve**, with every gap becoming an action.

| Capability | What it does |
|---|---|
| Care recording | Smart daily log, voice Quick Log, offline drafts; every entry tagged to the 9 Quality Standards at the point of entry |
| Child profile | Plans, risks and a chronology that builds itself from signed records |
| Workforce | Staff, DBS, rota, leave, supervision and tasks |
| Compliance engine | Daily red/amber/green per home, child and standard against SCCIF and the Quality Standards; framework stored as versioned data |
| AI assistant | Summaries, RM coaching digest, Reg 45 drafts; every line cited; human approval required |
| Commissioner portal | RM-approved evidence packs, scoped to the placing authority |
| Learning (LMS) | Plays SCORM 1.2 and 2004; completions feed the training matrix and compliance engine |
| MCP server + open API | Staff use the platform from Claude, ChatGPT or Copilot with app permissions; any system connects through API, webhooks or CSV |

**Design principles:** rules decide compliance, AI explains and drafts, people sign. The framework is data, not code. Every claim traces to a signed record. Built for the smallest home first. Open by default.

## 4. Markets, in order

1. **Inkfish Care.** Tenant one under licence. Compass House goes live in February 2027, with 6 homes by end of 2027 and 32 homes in 8 clusters by 2031 (investor plan).
2. **Other providers.** Small and mid-sized groups who need group oversight, either as their recording system or as an intelligence layer over an incumbent tool (e.g. Clearcare).
3. **Commissioners and regional care co-operatives.** Free evidence views that make Intelligence the expected standard for transparency and pull providers to the platform.

## 5. Business model (working assumptions to test)

| Tier | For | Proposed price |
|---|---|---|
| Intelligence | Providers keeping another recording system | £250 per home per month |
| Complete | Providers using Intelligence as system of record | £450 per home per month |
| Group | Groups of 10+ homes | £550 per home per month, volume discounts |
| Commissioner | Placing authorities and RCCs | Free |
| Learning add-on | Intelligence-tier providers | £4 per staff user per month |

Onboarding and data migration are charged once per tenant. Inkfish Care pays under the licence agreement between Inkfish Intelligence and Inkfish Care (terms to be agreed).

## 6. Investment

| Item | Estimate |
|---|---|
| MVP build to go-live (Nov 2026 to Feb 2027), incl. 15% contingency | £268,065 |
| Year 1 total, employed team after MVP | £769,963 |
| Year 1 total, contractor team throughout | £908,765 |
| Monthly run cost at 6 homes (hosting, AI, tooling) | about £2,000 |
| AI model cost per home per month | about £7 (budget £20) |

People are 85% to 90% of cost. Hosting and AI cost per home falls from about £337 at 6 homes to about £48 at 500 homes, so margin depends on reaching external tenants, not on cutting infrastructure. All figures exclude VAT and the Product Lead's existing salary. See the Cost Plan for the full breakdown.

## 7. Success measures (90 days after go-live)

| Metric | Target |
|---|---|
| Shifts with records completed on platform | 100% |
| Red compliance items older than 7 days | 0 |
| RM time on a Reg 45 report | Under 2 hours |
| AI drafts accepted with minor edits | 80% or more |
| AI sentences with a source citation | 100% |
| Mandatory courses current, tracked in the LMS | 100% (target to confirm with RI) |
| Commissioner evidence pack turnaround | Under 1 working day |
| Availability | 99.9% monthly |

## 8. Why now

- Ofsted's response to the July 2026 consultation is due in early 2027, and the MVP goes live in February 2027 with the framework stored as data, ready to switch.
- Secure-fit grading rewards criterion-level evidence, which a daily rules engine produces as a by-product.
- Claude Sonnet 4.6 runs in-region in AWS London, so AI can be used with UK-only processing.

## 9. Strategic risks

| Risk | Mitigation |
|---|---|
| MVP not ready before first placement | Fixed scope; paper-plus-upload fallback for any module not ready |
| Funding for the separate Intelligence raise lands late | Start with core engineers; Inkfish Care licence fee as bridge |
| Incumbents and funded entrants add AI (CareClarity, Elyndra) | Win on daily criterion-level evidence, group oversight and commissioner transparency; integrate with incumbents |
| Ofsted's final model differs from consultation | Framework-as-data; criteria loaded when Ofsted publishes |
| AI error in a child's record | Draft-only, citations, approval, evaluation set, decision log |

## 10. Decisions needed to start on 2 November 2026

1. Approve the MVP build, held in the Intelligence company.
2. Confirm Compass House's first-placement date, which sets go-live.
3. Approve the contractor build team to start in week one.
4. Name the RI as care practice adviser (0.2 FTE).
5. Choose the first council for a data sharing agreement.

## Open questions

- [ ] Licence terms and fee between Inkfish Intelligence and Inkfish Care
- [ ] Pricing validation with at least 3 external providers before R2
- [ ] Confirm the "no provider offers this today" claim against the market before external sales (Lief, CareClarity and Elyndra overlap)
