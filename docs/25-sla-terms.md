# 25 · Service Level Agreement and Terms of Service (Outline)

**Status:** Draft heads of terms v0.1 for legal drafting · **Date:** 30 October 2026
Outline for the licence with Inkfish Care (tenant 1) and the standard customer terms for external tenants (R2). Not a contract. Commercial figures are working assumptions from 00c §12.

## Part A · Service Level Agreement

### A1 Availability
| Item | Commitment |
|---|---|
| Monthly availability | 99.9% (about 43 minutes' downtime a month) |
| Measured | Synthetic checks every minute on sign-in, record save and dashboard; excludes planned maintenance and customer-caused issues |
| Planned maintenance | Outside 07:00–23:00 UK; 5 working days' notice; emergency maintenance as needed with notice as soon as possible |
| Status page | [URL] with incident updates |

### A2 Support
| Priority | Definition | Response | Update cadence | Target resolution |
|---|---|---|---|---|
| P1 Critical | Platform down, data exposure, safeguarding function unavailable | 30 minutes, 24/7 | Hourly | 4 hours (workaround or fix) |
| P2 High | Major feature unusable, no workaround | 2 business hours | Every 4 hours | 1 business day |
| P3 Medium | Feature impaired, workaround exists | 1 business day | Daily | 5 business days |
| P4 Low | Question, cosmetic issue | 2 business days | As needed | Next release |

Business hours: 08:00–18:00 UK, Monday–Friday excluding bank holidays ⚠. Channels: in-app help, email [support@], phone for P1.

### A3 Service credits (external tenants, R2)
| Monthly availability | Credit (% of monthly fee) |
|---|---|
| < 99.9% | 5% |
| < 99.5% | 10% |
| < 99.0% | 25% |
Credits are the sole remedy for availability shortfalls, capped at [25]% of the monthly fee ⚠ legal to confirm.

### A4 Data commitments
- RPO 15 minutes; RTO 4 hours; quarterly restore tests (summary available on request).
- UK data residency for storage, processing and AI inference.
- Security: Cyber Essentials Plus; annual pen test; ISO 27001 target Year 1.
- Breach notification to the customer within [24] hours of awareness (DPA).

### A5 Reporting
Monthly service report: availability, incidents, support tickets, AI acceptance metrics, planned changes.

## Part B · Terms of service (heads of terms)

| Topic | Proposed term |
|---|---|
| Parties | Inkfish Intelligence (supplier) and customer (provider organisation) |
| Service | Platform modules per tier (Intelligence / Complete / Group); commissioner access free to placing authorities |
| Fees | Per registered home per month: Intelligence £250, Complete £450, Group £550 (volume discounts); Learning add-on £4 per staff user per month on Intelligence tier; onboarding and migration charged once ⚠ working assumptions |
| Inkfish Care | Separate licence agreement; fee and terms to be agreed (open decision) |
| Term | [12] months, auto-renewing; [90] days' notice ⚠ |
| Data ownership | Customer owns its data; supplier is processor under the DPA (doc 15) |
| Exit | Full export in documented formats (JSON/CSV + PDFs); handover support; deletion after confirmed handover, respecting statutory retention held by the customer |
| AI | AI outputs are drafts; customer remains responsible for approving content and for care decisions; no training on customer data |
| Acceptable use | No unlawful content; no attempts to circumvent isolation; MCP use only via approved clients |
| Customer responsibilities | User management, accurate records, approvals, device security, data sharing agreements with authorities |
| Warranties | Service performs materially per documentation; supplier uses reasonable skill and care |
| Liability | Cap of [12 months' fees] ⚠; carve-outs for data protection breaches to be negotiated; no exclusion for death or personal injury caused by negligence |
| IP | Supplier owns the platform; customer owns its data and content; feedback licence |
| Confidentiality | Mutual |
| Changes | Supplier may improve the service; material reductions require notice; rule pack/framework changes notified in advance |
| Suspension | For non-payment or security risk, with notice except in emergencies |
| Governing law | England and Wales |

## Open questions

- [ ] Legal drafting of both documents
- [ ] Liability cap and data protection carve-outs
- [ ] Inkfish Care licence fee and terms
- [ ] Support model during hypercare vs steady state
