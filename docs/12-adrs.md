# 12 · Architecture Decision Records

**Status:** Draft v0.1 · **Date:** 30 October 2026
Format: Context · Decision · Consequences. Status values: Proposed, Accepted, Superseded. Decisions marked Accepted reflect the MVP Specification (00b); confirm at Gate 1.

---

## ADR-001 · Modular monolith over microservices
**Status:** Accepted
**Context:** Team of about four engineers; 14 weeks to go-live; one tenant at launch.
**Decision:** One NestJS deployable with strict module boundaries (in-process interfaces, no cross-module table access). Python AI service separate.
**Consequences:** Fast delivery and simple operations. Splitting into services later is possible because boundaries are enforced. Risk of boundary erosion, so add lint rules for module imports.

## ADR-002 · TypeScript end to end, Python for AI
**Status:** Accepted
**Context:** Shared types between PWA and API reduce defects; Python has the strongest AI tooling.
**Decision:** Next.js + NestJS in TypeScript; FastAPI in Python for the AI service.
**Consequences:** Two languages to support; contract between them defined by OpenAPI.

## ADR-003 · Shared database with PostgreSQL row-level security
**Status:** Accepted
**Context:** Must isolate tenants and placing authorities; small team; future large tenants.
**Decision:** Shared schema, `tenant_id` on every row, RLS policies, API checks as second layer. Dedicated databases possible for large tenants later.
**Consequences:** Isolation enforced in the database; every query path must set session context; automated isolation tests are a go-live blocker.

## ADR-004 · Rules engine owns compliance; AI never writes status
**Status:** Accepted
**Context:** Ofsted judges provider decisions; auditors must see why an item is red.
**Decision:** Deterministic TypeScript rule packs, versioned and tested; AI reads signed records only and produces drafts.
**Consequences:** Explainable compliance; AI value limited to drafting and search in MVP.

## ADR-005 · Framework as data
**Status:** Accepted
**Context:** Ofsted is changing the framework in 2027–28.
**Decision:** Frameworks, criteria, standards mappings and evidence rules are versioned data; records are tagged once to Quality Standards.
**Consequences:** Framework switch is a data release. Rule logic still lives in code for complex conditions; keep the data/code split documented.

## ADR-006 · Column-level encryption for sensitive child fields
**Status:** Proposed
**Context:** Special category data about looked-after children.
**Decision:** Application-level envelope encryption with per-tenant KMS data keys for identifiers (name, DOB, addresses, relationship names). Blind index for exact-match search.
**Consequences:** No free-text search on encrypted fields; slightly higher latency. Alternative (pgcrypto) rejected because keys would sit in the database session.

## ADR-007 · WorkOS for identity
**Status:** Accepted (00b); PRD listed Keycloak vs WorkOS as open
**Context:** Need MFA, Entra SSO for Inkfish, SAML/OIDC for councils and future tenants, minimal ops.
**Decision:** WorkOS AuthKit (managed).
**Consequences:** Vendor dependency and per-connection SSO pricing. Keycloak self-hosting rejected on ops load. Confirm WorkOS data residency and add to sub-processor list.

## ADR-008 · Backup residency
**Status:** Proposed
**Context:** PRD asks for cross-region encrypted copies "within the UK where possible", but AWS has one UK region.
**Decision (proposed):** Keep all backups in eu-west-2, using cross-account immutable copies (AWS Backup vault lock) for resilience. No cross-region copies unless the DPIA accepts an exception.
**Consequences:** Regional outage risk accepted and covered in the business continuity plan (doc 24).

## ADR-009 · Claude Sonnet 4.6 on Bedrock, London in-region
**Status:** Accepted
**Context:** UK-only processing requirement; only Sonnet 4.6 and Opus 4.6 run in-region in London per AWS (Oct 2026).
**Decision:** Sonnet 4.6 via Bedrock in eu-west-2; model gateway allows swap.
**Consequences:** Model choice constrained by in-region availability; re-evaluate quarterly.

## ADR-010 · Build SCORM player on scorm-again
**Status:** Accepted
**Context:** SCORM 1.2 and 2004 needed in MVP; keep learner data in our stack.
**Decision:** Open-source scorm-again runtime in a sandboxed iframe; Rustici Engine as licensed fallback.
**Consequences:** About 50 engineer days; conformance risk mitigated by a test set and fallback.

## ADR-011 · MCP server inside the core, read and draft only
**Status:** Accepted
**Context:** Staff want to use their AI assistants; no back door allowed.
**Decision:** Remote MCP (Streamable HTTP, OAuth 2.1) as a thin layer over core services; MVP tools read or create drafts only.
**Consequences:** One permission model and audit trail; write tools wait for R2 with confirmation steps.

## ADR-012 · Transactional outbox for webhooks
**Status:** Accepted
**Context:** No lost events; no dual-write inconsistency.
**Decision:** Write OutboxEvent in the same transaction as the record; dispatcher delivers with retries.
**Consequences:** At-least-once delivery; consumers must de-duplicate.

## ADR-013 · PWA first, native later
**Status:** Accepted
**Context:** Tablets on shift; small team.
**Decision:** Next.js PWA with IndexedDB offline drafts; React Native in R2 for offline-heavy use and NFC.
**Consequences:** iOS PWA limits (storage eviction, background sync); mitigate with explicit sync status and 12-hour draft window.

## ADR-014 · Digital MAR without device integration in MVP
**Status:** Proposed (open decision in 00a/00b)
**Context:** e-MAR carries clinical risk; time is short.
**Decision (proposed):** Digital MAR records (administration, PRN, errors) without barcode or NFC; full e-MAR in R2.
**Consequences:** Needs clinical risk review and RI sign-off before Gate 2.

## Template

```
## ADR-NNN · Title
**Status:** Proposed | Accepted | Superseded by ADR-XXX
**Context:**
**Decision:**
**Consequences:**
```
