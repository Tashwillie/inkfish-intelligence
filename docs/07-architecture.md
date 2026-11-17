# 07 · Technical Architecture

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sources:** 00a §6, 00b §5, 00c §5. MVP choices follow 00b where 00a left a decision open.

## 1. Overview

A TypeScript modular monolith on AWS London (eu-west-2) with a separate Python AI service, sharing one PostgreSQL database with row-level security per tenant. Every user, AI assistant and partner system enters through one edge. External systems connect only through the API, webhooks, files or the MCP server, all on the same service layer: one set of rules and one audit trail.

```
 Staff PWA    Commissioner portal    AI assistants (MCP)    Partner systems (API/webhooks/CSV)
     \               |                       |                        /
      ---------- Edge: CloudFront · ALB · WAF · WorkOS (OIDC/SAML, MFA) ----------
                                     |
            Core platform (NestJS modular monolith, ECS Fargate)
   Care · Child · Workforce · Learning · Compliance engine · Evidence · Integration · MCP
          |                |                 |                     |
   PostgreSQL (RDS,     S3 (KMS)        Redis/BullMQ +        AI service (FastAPI)
   RLS, pgvector)     files, courses    outbox → webhooks     → Bedrock London
          |                                                   (Claude Sonnet 4.6)
     Append-only audit
```

## 2. Stack (MVP)

| Layer | Choice | Why |
|---|---|---|
| Front end | Next.js (React, TypeScript) PWA, Tailwind; offline drafts in IndexedDB | One codebase for tablet and desktop; works on patchy Wi-Fi |
| SCORM runtime | Open-source scorm-again in a sandboxed player; Rustici Engine as licensed fallback | No licence fee; learner data stays in our stack |
| Core API | NestJS (TypeScript), REST + OpenAPI 3.1 | Strong modules; spec doubles as public contract |
| MCP server | Inside the core (Streamable HTTP, OAuth 2.1, stateless) | No back door; same permissions and audit |
| Rules engine | TypeScript rule packs in the core, versioned in Git, reading framework data from the DB | Deterministic, testable, explainable |
| AI service | Python FastAPI; Claude Sonnet 4.6 on AWS Bedrock with London in-region inference; pgvector retrieval; model gateway | Best AI tooling; UK-only processing |
| Database | Amazon RDS PostgreSQL (Multi-AZ), row-level security, pgvector | Relational fits care data; isolation enforced in DB |
| Files | S3, KMS-encrypted, per-tenant prefixes; course packages via CloudFront signed URLs | Documents, photos, signed PDFs, SCORM |
| Jobs and events | Redis + BullMQ (scheduled runs); transactional outbox → webhook dispatcher | Nightly compliance runs; no lost events |
| Identity | WorkOS AuthKit (OIDC), MFA for all; tenant SSO via SAML/OIDC; Microsoft Entra ID for Inkfish staff | Fits M365 estate; councils can federate |
| Hosting | AWS eu-west-2, ECS Fargate, Terraform, GitHub Actions | UK residency, IaC, no servers to patch |
| Observability | OpenTelemetry, CloudWatch, Sentry; append-only audit table | Debugging plus tamper-evident audit |

## 3. Core modules

| Module | Responsibilities | Owns tables |
|---|---|---|
| Tenancy | Tenants, homes, users, roles, settings | Tenant, Home, User, RoleAssignment |
| Care | Records, versions, sign-off, smart daily log | Record + subtypes, RecordVersion |
| Child | Profile, placements, plans, chronology | Child, Placement, Plan |
| Workforce | Staff, supervision, rota, leave, tasks | StaffMember, Supervision, Shift, Task |
| Learning | Courses, packages, assignments, attempts, certificates, qualifications | Course, Package, Assignment, Attempt, Certificate, Qualification |
| Compliance | Framework data, rule runs, results, actions | Framework, Criterion, EvidenceRule, RuleResult, Action |
| Evidence | Evidence packs, commissioner requests | EvidencePack, Request |
| AI gateway | Calls AI service; stores AIOutput and approvals | AIOutput, Approval |
| Integration | API clients, webhooks, CSV jobs, ExternalRef | ApiClient, WebhookSubscription, OutboxEvent, ImportJob |
| MCP | Tool registry, allow-lists, call logging | McpToolPolicy |
| Audit | Append-only events | AuditEvent |

Modules talk through in-process interfaces, never by reading each other's tables. This keeps a later split into services cheap.

## 4. Multi-tenancy and isolation

- Shared database, shared schema, `tenant_id` on every row, enforced by PostgreSQL RLS policies and checked again in the API.
- Session variables set per request: `app.tenant_id`, `app.user_id`, `app.role`, `app.home_ids`, `app.authority_id`.
- Commissioner access: RLS policy joins Placement → placing authority = user's authority, and only on approved EvidencePack rows.
- Per-tenant KMS keys for files; column-level encryption for sensitive child fields (pgcrypto or application-level envelope encryption; see ADR-006).
- A large tenant can move to a dedicated database later without code changes.

## 5. Key flows

**Record save:** PWA → API (validate, tag check) → DB transaction writes Record + AuditEvent + OutboxEvent → on-save rules run → RuleResult updated → webhook dispatcher delivers `record.signed`.

**Nightly compliance:** BullMQ job per tenant → load active rule pack + framework version → evaluate per home/child/standard → write RuleResult history → create or close Actions → notify owners.

**AI draft:** User requests → AI gateway builds request with record references (pseudonymised IDs) → AI service retrieves signed records (pgvector + filters in user scope) → Bedrock (London) → citation validation (every sentence must map to record IDs) → AIOutput saved as draft → RM approves, edits or rejects.

**SCORM:** Upload zip → validate imsmanifest.xml → store in S3 → serve via CloudFront signed URL → scorm-again runtime in sandboxed iframe → CMI data posted to Learning API → Attempt updated → on completion write Certificate + training matrix → compliance recalculates.

**MCP:** Assistant → MCP endpoint (OAuth 2.1 token for the signed-in user) → tool handler calls the same service methods as the REST API → RLS applies → response minimised → AuditEvent with user, client and tool.

## 6. Environments

| Env | Data | Access |
|---|---|---|
| dev | Synthetic only | Engineers |
| staging | Synthetic only; production-like infrastructure | Engineers, UAT testers |
| production | Live | Break-glass for engineers; normal access for tenant users |

No production data in dev or staging. Separate AWS accounts per environment; immutable backups in a separate account (full system).

## 7. Scaling path (full system)

- Split modules into services only when scale or team size demands it.
- Add EventBridge/SQS event bus; change data capture to S3 data lake; dbt; warehouse for group and regional insight.
- Aurora PostgreSQL from around 100 homes; OpenSearch for retrieval at scale.
- React Native app in R2 for offline-heavy shifts and NFC (e-MAR).

## 8. Quality attributes

| Attribute | Target | How |
|---|---|---|
| Availability | 99.9% | Multi-AZ RDS, ECS across AZs, health checks, zero-downtime deploys |
| Recovery | RPO 15 min, RTO 4 h | RDS point-in-time recovery, cross-region encrypted copies kept in the UK where possible ⚠, quarterly restore test |
| Performance | Save < 500 ms; page < 2 s on 4G | Indexed queries, CDN, lean PWA bundle |
| Security | See doc 17 | WAF, MFA, RLS, KMS, audit |

⚠ AWS has one UK region (London). Cross-region copies would leave the UK. Decide in ADR-008: in-region cross-account backups only, or a documented exception.

## Open questions

- [ ] ADR-008 backup residency (see ⚠ above)
- [ ] Confirm Claude Sonnet 4.6 in-region availability and quotas in eu-west-2 for Phase 1
- [ ] Shared-tablet session model and offline encryption
