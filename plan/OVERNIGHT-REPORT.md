# Overnight report

Branch: `overnight-build` only. Nothing was merged, and no pull request was opened.

## Where this session started

Latest commit before this session: `8e8fb75` (local WIP). The backlog file still said almost every ticket was "To do", but the code already covered M1–M4 and learning tickets T-050 to T-053 (schema, catalogue, SCORM player, assignments and reminders). The next open ticket was **T-054**.

## Ticket completed

| Ticket | Commit | What landed |
|---|---|---|
| T-054 | `4c32acf` | Training matrix at `/learning/matrix`, certificate on a passed attempt, amber within 30 days then red, external Level 3 / Level 5 qualifications with evidence upload. FR-LMS-5, FR-LMS-6, FR-WF-2. |

## Decision default applied

| # | Applied | Why |
|---|---|---|
| 13 | Yes, in T-054 | Level 3 within 24 months of the care-role start date and Level 5 within 36 months, stored in `qualification_timescale` with `verified = false`. Managers can change the months. The API cannot mark a timescale verified. This is the default already written in `plan/OPEN-DECISIONS.md`, taken from `docs/00b-mvp-specification.md`. Regulations 32 and 28 are still unverified in `docs/05-regulatory-requirements-map.md`. |

No other open decision was needed for this ticket. Go-live blockers (licence, first placement date, data sharing agreements, legal review, ISO and DPO appointments) were left for the owner.

## Left for the owner

- Confirm or replace decision 13, then record it in `docs/12-adrs.md`. Until then the rows stay `verified = false`.
- UK residency checks 19 (WorkOS) and 20 (Sentry) are still open. Nothing in this change sends data to either.
- Decisions 14, 15 and 17 stay open. They are needed later (Bedrock, SMS, backups) and were not guessed.
- The training matrix does not copy the design's AI booking panel, export, print or "book session" controls. Those need later tickets (AI drafts, and a real booking flow). Status is a chip with words, not a colour-only block.
- Milestone M5's "done when" line (a SCORM 1.2 and a 2004 course play, resume, and write completion to the matrix in the browser) was not walked in Playwright this session. The API test covers certificate issue, resume was already in T-052, and the matrix reads that certificate.

## Tests and typecheck

Passed on this machine (local PostgreSQL 16, synthetic fixtures only):

- `apps/api` typecheck
- `apps/web` typecheck, including the Playwright tsconfig
- ESLint on the learning, workforce, matrix, access and card files that changed
- `training-status.spec.ts`, `matrix.spec.ts`, `attempts.spec.ts`
- `isolation-harness.spec.ts` (includes `qualification_timescale`)
- `module-boundaries.spec.ts`
- `packages/shared` `access.test.ts`
- `apps/web` `matrix-screen.test.tsx`

Not run: the full monorepo suite, axe in a browser, or a signed-in click-through of `/learning/matrix`. The page needs a session and live staff and course rows. The screen test renders the loaded, empty and error states from props.

## Where to pick up

**T-060.** Schema for Framework is already seeded (T-022). T-060 adds EvaluationArea, Criterion, CriterionStandard, EvidenceRule, RulePackVersion, RuleRun, RuleResult and Action, with RLS and isolation tests. Read `docs/08` §8–9 first. Decision 12 (Reg 44 visitor sign-in is R2) matters at T-066, not T-060.
