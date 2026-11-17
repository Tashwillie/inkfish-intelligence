# 13 · Development Standards and CI/CD

**Status:** Draft v0.1 · **Date:** 30 October 2026 · Applies to all contributors, employed or contractor

## 1. Repositories

| Repo | Contents |
|---|---|
| `intelligence-platform` | Monorepo (pnpm + Turborepo): `apps/web` (Next.js PWA), `apps/api` (NestJS core incl. MCP), `packages/shared` (types, schemas), `packages/rules` (rule packs + tests) |
| `intelligence-ai` | Python FastAPI AI service, prompts, evaluation set |
| `intelligence-infra` | Terraform modules and environments |
| `intelligence-docs` | Developer docs, ADRs, runbooks (mirrors project docs) |

## 2. Branching and reviews

- Trunk-based: short-lived branches off `main`, merged by pull request.
- Every PR: linked story with FR ID, description, tests, screenshots for UI.
- **One approving review minimum; two for** rules engine, RLS policies, auth, encryption, AI prompts and MCP tools.
- Conventional Commits (`feat:`, `fix:`, `chore:`…) for changelog generation.
- No direct pushes to `main`; branch protection with required checks.

## 3. Code standards

- TypeScript `strict`; ESLint + Prettier; no `any` without justification comment.
- Module boundaries enforced by lint rule (no cross-module imports except public interfaces).
- Python: ruff, black, mypy strict.
- Every DB query runs with tenant context; raw SQL needs a reviewer from the security list.
- No secrets in code; AWS Secrets Manager only.
- No child data in logs. Log record IDs, never content. A Sentry scrubber strips request bodies.
- Feature flags for unreleased features (per tenant).

## 4. Testing

| Layer | Requirement |
|---|---|
| Rules engine | 100% of rules have tests; 80%+ coverage; golden fixtures per rule |
| API | 80%+ coverage; contract tests against OpenAPI |
| RLS / isolation | Automated test suite: cross-tenant and cross-authority access attempts must fail (go-live blocker) |
| Web | Component tests; Playwright end-to-end for key journeys (J1–J7); axe accessibility checks in CI |
| SCORM | Conformance suite with 1.2 and 2004 packages |
| AI | Evaluation run on every prompt or model change (doc 11) |
| Performance | k6 load test before go-live (save < 500 ms p95) |

## 5. CI/CD (GitHub Actions)

1. **On PR:** lint, type-check, unit tests, contract tests, SAST (CodeQL), dependency scan (Dependabot/Snyk), container scan, secret scan, axe checks, preview environment (synthetic data).
2. **On merge to main:** build images → push to ECR → deploy to staging (Terraform plan/apply with approval for infra changes) → E2E tests → evaluation run if AI changed.
3. **Production:** manual approval by tech lead; blue/green on ECS; DB migrations backward-compatible (expand → migrate → contract); automatic rollback on health-check failure.
4. **Release notes** generated from commits; rule pack and prompt version changes highlighted.

## 6. Database migrations

- Prisma or TypeORM migrations ⚠ choose at Gate 1; reviewed like code.
- No destructive migration without a backup checkpoint and a rollback plan.
- RLS policies live in migrations and are tested.

## 7. Infrastructure

- Terraform for everything; no console changes in production (drift detection weekly).
- Separate AWS accounts: dev, staging, production, backup (vault-locked).
- Least-privilege IAM; engineers use SSO with short-lived credentials; production access is break-glass, logged and reviewed.

## 8. Definition of done

- [ ] Acceptance criteria met and demoed
- [ ] Tests written and passing; coverage thresholds held
- [ ] Accessibility checked (axe + keyboard)
- [ ] Audit events emitted for any child-data read/write
- [ ] OpenAPI updated; docs updated
- [ ] Security review where required (§2)
- [ ] Feature flag and release note entry

## 9. Contractor onboarding and IP

- Contracts assign IP to Inkfish Intelligence; NDA; confidentiality for child data.
- Company-managed devices or hardened VDI; MFA; no local copies of production data.
- Offboarding: access revoked same day; knowledge handover documented (contractor model needs strong documentation).

## Open questions

- [ ] ORM choice (Prisma vs TypeORM vs Drizzle)
- [ ] Device policy for contractors
- [ ] Code ownership file (CODEOWNERS) for security-sensitive paths
