# 02 · Competitor Analysis

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sources:** 00b, 00c, lief.care (October 2026), public coverage of CareClarity, Elyndra and Clearcare

## 1. Summary

The market already has a funded AI entrant (Elyndra), an AI document-review product mapped to SCCIF (CareClarity), a dominant recording incumbent (Clearcare) and a close like-for-like competitor (Lief). "No provider offers this today" will not hold up as a claim. Intelligence must match Lief's core and win on four things none of them describe together:

1. **Daily, rule-based compliance at criterion level**, built for secure-fit grading
2. **A commissioner portal** with RM-approved evidence per placed child
3. **A real LMS** that plays SCORM 1.2 and 2004, linked to compliance
4. **Openness:** public API, webhooks, CSV and an MCP server for AI assistants

## 2. Landscape

| Player | Positioning | Strengths | Gaps for buyers | Implication for us |
|---|---|---|---|---|
| **Lief** | Children's homes and supported accommodation platform | Smart daily log, voice Quick Log, one-click and Reg 45 reports, AI summarising, SCCIF and Quality Standards dashboards, inspection hints, tasks/rota/leave/training records, in-app DBS checks, young-person view, PDF export; Cyber Essentials Plus, ISO 27001, DSPT | No integrations named; training courses but no LMS; no commissioner portal described | Baseline buyers will compare against. Match feature for feature, then add the LMS, portal, API and MCP |
| **Clearcare** | Children's homes management software, reportedly used by over half of UK children's homes | Incumbent; deep recording workflows | Not positioned on daily compliance intelligence | Do not force a rip-and-replace: build an import and sync connector (R2) and sell the Intelligence tier on top |
| **CareClarity** | Seven AI tools that review care documents against SCCIF and the Quality Standards | Already sells AI review | Reviews documents after the fact; not a system of record | AI document review is a feature, not a moat. Lead with daily rules and evidence |
| **Elyndra** | AI operating system for social care, children's care first; raised £1.1m | Funded, AI-first | Early stage | Direct competitor for AI mindshare; differentiate on regulatory depth and commissioner transparency |
| **Log my Care, Nourish, Person Centred Software** | Adult-focused care recording | Mature recording, DSPT-aligned | Not children's-home specific; weak on SCCIF | Low threat in children's homes |

## 3. Feature comparison with Lief

| Capability | Lief (from its website) | Inkfish Intelligence MVP |
|---|---|---|
| Smart daily log and voice logging | Yes | Yes |
| SCCIF and Quality Standards dashboards | Yes | Yes, checked daily per criterion |
| AI report summaries and Reg 45 | Yes | Yes, every line cited |
| Staff tasks, rota, leave, training records | Yes | Yes, training fed by the LMS |
| DBS checks in-app | Yes | Tracking in MVP; online checks via umbrella body in R2 |
| Young person view | Yes | R2 (young person app) |
| Staff training | Records and courses | **Full LMS, plays SCORM 1.2 and 2004** |
| Commissioner portal | Not described | **Yes, by placing authority** |
| Open API and webhooks | None named | **Yes** |
| Use from AI assistants (MCP) | Not described | **Yes** |
| Assurance | CE+, ISO 27001, DSPT | CE+ at MVP; ISO 27001 Year 1; DSPT recommended |

## 4. Where we are behind at launch

- **Young person app** (Lief has a young-person view). Ours ships in R2; MVP captures voice of the child through staff-supported input.
- **ISO 27001 and DSPT.** Lief holds them; we target ISO 27001 in Year 1 and treat DSPT as recommended. Councils may ask, so start DSPT early.
- **Track record.** Lief and Clearcare have live customers; we have one home. Proof comes from Compass House metrics at 90 days.

## 5. Positioning statement

For providers who must prove quality every day under secure-fit grading, Inkfish Intelligence is the care platform that checks every record against the Ofsted framework daily, shares approved evidence with placing councils, and connects to the tools staff already use. Unlike recording systems with dashboards bolted on, every status in Intelligence explains its rule, regulation and source records.

## 6. Monitoring

Review competitors quarterly: product pages, pricing, funding news, Ofsted framework changes. Owner: Product Lead.

## Open questions

- [ ] Verify Clearcare's market share claim with a primary source before using it externally
- [ ] Obtain Lief's pricing (not public) through a buyer conversation
- [ ] Assess whether CareClarity or Elyndra partner with incumbents (channel risk)

## Sources

- [Lief](https://lief.care/)
- [CareClarity on Product Hunt](https://www.producthunt.com/p/careclarity/careclarity)
- [UKTN: Elyndra raises £1.1m](https://www.uktech.news/medtech/social-care-platform-elyndra-scores-1-1m-20250627)
- [Children in Scotland: Clearcare](https://childreninscotland.org.uk/?p=44754)
