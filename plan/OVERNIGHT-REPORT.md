# Overnight report

Branch: `overnight-build` only. Nothing was merged, and no pull request was opened.

## Tickets completed

| Ticket | Commit | What landed |
|---|---|---|
| T-054 | `4c32acf` | Training matrix, certificate on a pass, amber within 30 days then red, Level 3 / Level 5 evidence. |
| T-060 | `451064f` | Rule pack versions, runs, append-only results, and actions. |
| T-061 | `2e85d23` | Rule pack 1.0.0. Fifteen pure rules with green, amber, red and missing-data fixtures. The 2027 pack only regroups them. |
| T-062 | `a6ac335` | Nightly BullMQ sweep at 02:00 London, and an on-save check when a daily log is signed. Red and amber open an action; a later green closes it. |
| T-063 | `397e8f5` | Settings: editable notification thresholds, and overdue or due-soon supervision, training, plan reviews and actions. |
| T-064 | `9f1317b` | Ofsted readiness and standard detail. Every status shows the rule, regulation and source record ids. |
| T-065 | `863873c` | Actions list, open and closed. |
| T-066 | `6ae3885` | Reg 44 visits logged by the manager. Recommendations become actions. No visitor sign-in. |
| T-067 | `55817e5` | House dashboard and group overview use live shift counts and the latest red, amber and green. |
| T-070 | `282d1d8` | Versioned system prompt and stub drafts. Bedrock is still refused, including outside eu-west-2. |
| T-071 | `9211700` | Signed-record embeddings. Home and child filters run before vector distance. Stub width is 8. |
| T-072 | `c074e77` | Citation, entity, other-child and language checks. A failing sentence is dropped. |
| T-073 | `890400a` | AI output stays a draft until a named person approves, edits or rejects it. The edit diff is stored. |

`plan/BACKLOG.csv` marks T-001 through T-054, T-060 through T-067, and T-070 through T-073 as done.

## Decision defaults applied

| # | Ticket | What was applied |
|---|---|---|
| 13 | T-054 | Level 3 within 24 months and Level 5 within 36 months, `verified = false`. Managers can change the months. The API cannot mark a timescale verified. |
| 12 | T-066 | No independent-visitor sign-in. The manager logs the visit, the report and the recommendations. |
| 14 | T-070, T-071 | Stub provider only. Bedrock is rejected unless the region is eu-west-2, and it is still not called. Embeddings are an 8-number stub produced in the API. No record text is sent out. |

Red actions are due in 7 days and amber in 14. Those are operational dates in the runner, not a regulation. Notification thresholds start from the settings page and a manager can change them.

## Left for the owner

- Confirm decisions 12, 13 and 14, then record them in `docs/12-adrs.md`. Gate 2 still needs the responsible individual to sign off the rule pack. Gate 3 still needs the evaluation set signed off.
- UK residency for WorkOS (19) and Sentry (20) is still open. This work does not send data to either.
- SMS provider (decision 15) is still not chosen. Email is specified as Amazon SES in eu-west-2 when T-094 is built.
- Backup residency (17) and the MCP allow-list (18) were not reached.
- Go-live blockers stay with you: licence, first placement date, data sharing agreements, legal review, ISO and DPO, pen test, restore rehearsal, and UAT with Compass House staff.
- Reg 45 drafting, evidence packs, the public API, webhooks and MCP are not built.
- Readiness, actions, settings, Reg 44 and the drafts inbox are live lists. They are not a full visual match of every panel in the design HTML. AI settings on the settings screen are still T-100.
- Quick Log already shows keyword tag hints that staff must tick (decision 24, from T-034). It does not yet call the stub for an AI tidy. That is the rest of T-074.

## Tests

Passed on the files touched: API and web typecheck, ESLint on those files, rule-pack fixtures, compliance and retrieval specs, isolation for the new tables, Python pytest, ruff and mypy for the AI service, and the screen and access tests.

Not run: the full monorepo suite, axe in a browser, or a signed-in click-through. The new pages need a session. PostgreSQL here has pgvector 0.6 for the retrieval tests.

## Where to pick up

**T-074.** Quick Log: dictation is already on the new-log screen, and keyword tags are suggestions the member of staff must tick. The remaining work is an AI tidy from the stub that staff confirm before submit. It is not blocked.
