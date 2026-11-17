# Inkfish Intelligence: agent brief

You are building **Inkfish Intelligence**, an AI quality platform for UK children's homes. Staff record care once; a rules engine checks it every night against Ofsted's framework; AI drafts summaries and reports with citations; managers approve; placing councils see approved evidence. First customer: Compass House (Inkfish Care, Dudley), two children.

The records are about looked-after children. Treat every decision about data, access and AI as safety-critical.

## Where things are

| Need | Read |
|---|---|
| What ships in the MVP, acceptance criteria | `docs/00b-mvp-specification.md` (wins on scope) |
| Requirement IDs (FR-*, NFR-*) | `docs/04-srs.md` |
| Architecture, stack, flows | `docs/07-architecture.md`, `docs/12-adrs.md` |
| Tables and fields | `docs/08-data-model.md` |
| REST API, webhooks, MCP tools | `docs/09-api-mcp-spec.md` |
| AI behaviour, prompts, evaluation | `docs/11-ai-design.md`, `docs/21-ai-impact-assessment.md` |
| Coding, testing, CI rules | `docs/13-dev-standards.md`, `docs/23-test-strategy-uat.md` |
| Security and privacy rules | `docs/17-information-security-policy.md`, `docs/20-threat-model.md`, `docs/14-dpia.md`, `docs/19-retention-schedule.md` |
| Regulations behind the rules engine | `docs/05-regulatory-requirements-map.md` |
| Look and feel | `docs/27-design-spec.md`, `design/tokens/tokens.css` |
| Every screen, its route and release | `design/SCREENS.md` |
| What a screen looks like | `design/screens/<File>.html`, `design/screenshots/<File>.jpg` |
| What to build next | `plan/BUILD-PLAN.md` |
| Decisions not yet made | `plan/OPEN-DECISIONS.md` |

Read the relevant doc before writing code for a feature. If a doc and a request disagree, stop and say so.

## Stack (do not substitute)

- **Web:** Next.js (App Router, React, TypeScript strict), Tailwind, PWA with offline drafts in IndexedDB.
- **API:** NestJS modular monolith, REST + OpenAPI 3.1, MCP server inside the same app.
- **Rules:** TypeScript rule packs in `packages/rules`, deterministic, 100% tested.
- **AI service:** Python FastAPI calling Claude on AWS Bedrock in London (eu-west-2) through a model gateway. Local development uses a stub provider.
- **Data:** PostgreSQL with row-level security and pgvector; S3 for files; Redis + BullMQ for jobs; transactional outbox for webhooks.
- **Identity:** WorkOS AuthKit, MFA for everyone.
- **Infra:** AWS eu-west-2 only, ECS Fargate, Terraform, GitHub Actions.
- **Repo:** pnpm + Turborepo: `apps/web`, `apps/api`, `packages/shared`, `packages/rules`.

## Rules that are never broken

1. **Tenant isolation.** Every table has `tenant_id`. Every query runs inside a transaction that sets `app.tenant_id`, `app.user_id`, `app.role`, `app.home_ids`, `app.authority_id`. RLS policies live in migrations. Any new table ships with its policy and an isolation test in the same PR.
2. **Signed records are immutable.** No UPDATE or DELETE on a signed record. Changes create a new `RecordVersion` with a reason. No hard deletes of care records.
3. **AI never decides.** AI reads signed records only, produces drafts only, and never writes compliance status. Every AI sentence carries source record IDs, or it is dropped. A named person approves, edits or rejects every draft.
4. **Rules engine owns compliance.** Red, amber, green come from versioned rule packs. Every status exposes its rule, regulation reference and source record IDs.
5. **Audit everything.** Every read and write of child data emits an `AuditEvent` (user, API client or MCP client). The audit table is append-only.
6. **No child data in logs, errors, analytics or prompts to anything outside the AI service.** Log IDs, never content.
7. **UK only.** No service, CDN function, analytics tool, font host, error tracker region or AI endpoint outside the UK without a recorded decision.
8. **Synthetic data only.** Seeds, fixtures, tests and screenshots use invented data. Never paste real names, records or exports into code, tests, prompts or this chat.
9. **One service layer.** Web, public API and MCP call the same service methods. No second path to the data.
10. **Module boundaries.** A module never reads another module's tables; it calls that module's public interface.

## How to work

- Work one ticket at a time from `plan/BUILD-PLAN.md`. State the ticket ID and the FR IDs it covers before you start.
- For a screen: open `design/screens/<File>.html` and the screenshot, read its row in `design/SCREENS.md`, then build it from shared components and `tokens.css`. Match layout, wording and states. Do not copy the reference class names or inline styles; do not invent new colours, radii or shadows.
- The sample data in the designs is invented. Take structure from it, not facts.
- Write tests with the code: unit tests for services and rules, an isolation test for any new table, a Playwright test for the journey, axe on the page.
- Update the OpenAPI spec and docs in the same change.
- British English in all UI text, plain language, sentence case.
- If something needed is listed in `plan/OPEN-DECISIONS.md` as undecided, use the stated default, mark the code with `// DECISION-<n>`, and say so in your summary.
- Never mark work done with failing tests, skipped isolation tests or TODOs in security paths.

## Definition of done

Acceptance criteria met · tests passing with coverage held · axe and keyboard checked · audit events emitted for any child-data access · OpenAPI and docs updated · feature flag and release note entry · second reviewer for rules, RLS, auth, encryption, prompts and MCP tools.
