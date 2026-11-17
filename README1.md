# Inkfish Intelligence · Documentation Set

**Updated:** 30 October 2026 · **Owner:** Product Lead (Tash)
Design: **27 Design specification** ("Warm Glass" direction in Inkfish Care colours, from Tash's reference dashboards). Wireframes and dashboards: *Inkfish Intelligence Wireframes* (claude.ai design canvas), rows 1–2 wireframes, row 3 RM and RI dashboards.

## Source documents (copied from claude.ai docs, 29 Oct 2026)

| # | Doc | Notes |
|---|---|---|
| 00a | PRD & Architecture (Draft v0.1) | Original PRD |
| 00b | MVP Specification | **Wins for MVP scope** where sources differ |
| 00c | Full System Specification | Vision, modules, roadmap to R4, commercial model |
| — | Cost Plan | claude.ai doc: MVP £268,065; Year 1 £769,963 (employed route) |
| — | MVP Pitch deck | claude.ai slides |

## Document register

| # | Document | Phase | Status | Needs sign-off from |
|---|---|---|---|---|
| 01 | Vision & business case | Strategy | Draft | Board |
| 02 | Competitor analysis | Strategy | Draft | Product Lead |
| 03 | Personas & journeys | Strategy | Draft, validate in co-design | RM, RSWs |
| 04 | Software requirements spec (SRS) | Requirements | Draft | Product Lead, RI |
| 05 | Regulatory requirements map | Requirements | Draft, ⚠ verify reg numbers | RI, legal |
| 06 | Roadmap & release plan | Requirements | Draft | Board |
| 07 | Technical architecture | Technical | Draft | Gate 1 |
| 08 | Data model & ERD | Technical | Draft | Gate 1 |
| 09 | API & MCP spec | Technical | Draft | Tech lead |
| 10 | Integration specs | Technical | Draft | Tech lead, Inkfish IT |
| 11 | AI design | Technical | Draft | AI engineer, RI |
| 12 | Architecture decision records | Technical | 10 accepted, 4 proposed | Gate 1 |
| 13 | Dev standards & CI/CD | Technical | Draft | Tech lead |
| 14 | DPIA | Compliance | Draft for legal review · **go-live blocker** | Controller, DPO |
| 15 | DPA & council data sharing agreement | Compliance | Heads of terms · **go-live blocker** | Legal |
| 16 | Privacy notices (child-friendly, staff, families, commissioners) | Compliance | Draft | Controller, legal |
| 17 | Information security & access control policy | Compliance | Draft | Board, ISO |
| 18 | Incident response & breach plan | Compliance | Draft · rehearse before go-live | ISO |
| 19 | Retention schedule | Compliance | Draft, ⚠ verify periods | Controller, legal |
| 20 | Threat model (STRIDE) | Compliance | Draft | Security engineer |
| 21 | AI impact assessment & model card | Compliance | Draft · **go-live blocker** | Product Lead, RI, DPO |
| 22 | Accessibility statement & plan | Compliance | Template + plan | Product Lead |
| 23 | Test strategy & UAT scripts | Launch | Draft | RM, RI, Product Lead |
| 24 | Deployment runbook, DR & BCP | Launch/Ops | Draft | DevOps, RM |
| 25 | SLA & terms of service | Launch | Heads of terms | Legal |
| 26 | User & admin guides | Launch | Outline + quick-start | RM, RI |

## Differences found between source documents

| Topic | 00a PRD | 00b MVP spec / deck | Resolution in this set |
|---|---|---|---|
| Identity broker | Keycloak or WorkOS (open) | WorkOS AuthKit | WorkOS (ADR-007) |
| LMS | Training data via CSV from an external LMS | Full LMS playing SCORM 1.2/2004 in MVP | Full LMS (F7) |
| MCP server | Not mentioned | In MVP, read and draft only | In MVP (doc 09) |
| DSPT | Listed as an assurance item | Recommended, not blocking | Recommended, not blocking |
| Roles | 7 incl. Reg 44 Visitor | 6 (no Reg 44 Visitor) | Open question: Reg 44 Visitor in MVP or R2 |
| Backups | Cross-region copies "within the UK where possible" | Not specified | Only one AWS UK region; ADR-008 proposes in-region cross-account only |
| e-MAR | Build vs buy open | Digital MAR, no device integration | ADR-014 proposed; clinical risk review |

## Top open decisions (across all docs)

1. Compass House first-placement date (sets go-live)
2. Licence terms and fee between Inkfish Intelligence and Inkfish Care
3. First placing authority for a data sharing agreement
4. Legal confirmation of lawful bases, retention periods and contract terms (budget £5,000 for DPIA/AI review)
5. Approved MCP client policy
6. Digital MAR scope and clinical risk sign-off
7. Appoint Information Security Officer and DPO (or service)
