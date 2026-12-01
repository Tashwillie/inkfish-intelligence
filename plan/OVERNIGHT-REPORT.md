# Overnight report

Branch: `overnight-build` only. Nothing was merged, and no pull request was opened.

## Tickets completed

| Ticket | Commit | What landed |
|---|---|---|
| T-054 | `4c32acf` | Training matrix, certificate on a pass, amber within 30 days then red, Level 3 / Level 5 evidence. |
| T-060 | `451064f` | Rule pack versions, runs, append-only results, and actions. Framework tables were already there from T-022. |
| T-061 | `2e85d23` | Rule pack 1.0.0: 15 pure rules with green, amber, red and missing-data fixtures. Draft 2027 pack only regroups them. |
| T-062 | `a6ac335` | Nightly BullMQ sweep at 02:00 London, and an on-save check when a daily log is signed. Red and amber open an action; a later green closes it. |
| T-063 | `397e8f5` | Settings at `/admin/settings`: editable notification thresholds, and supervision, training, plan reviews and open actions that are overdue or due within 30 days. |
| T-064 | `9f1317b` | Ofsted readiness at `/quality` and standard detail at `/quality/standards/[code]`. Each status shows the rule, regulation and source record ids. |
| T-065 | `863873c` | Actions list at `/actions`, open and closed, from the same rows the runner writes. |

`plan/BACKLOG.csv` now marks T-001 through T-054 and T-060 through T-065 as done. That matches the code on this branch, not only this session.

## Decision defaults applied

| # | Where | What |
|---|---|---|
| 13 | T-054 | Level 3 within 24 months and Level 5 within 36 months, stored in `qualification_timescale` with `verified = false`. Managers can change the months. The API cannot mark a timescale verified. Regulations 32 and 28 are still unverified in `docs/05`. |

No other numbered decision was required for T-060 to T-065. Action due dates of 7 days (red) and 14 days (amber) are an operational choice in the runner, not a regulation. Notification thresholds start at the values on the settings page (for example a weekly voice-of-the-child interval, not the sample “every 3 days” in the design) and a manager can change them. They are not a verified legal limit.

## Left for the owner

- Confirm or replace decision 13, then record it in `docs/12-adrs.md`.
- UK residency for WorkOS (19) and Sentry (20) is still open. This work does not send data to either.
- Bedrock, SMS and backup residency (14, 15, 17) were not needed yet.
- Go-live blockers (licence, placement date, data sharing agreements, legal review, ISO and DPO) were not decided.
- Gate 2 still needs the responsible individual to sign off the rule pack. Pack 1.0.0 is the build default, not that sign-off.
- Reg 44 and Reg 45 visits are not logged yet, so the overdue list does not invent a red for a missing visit. That is T-066.
- The readiness and actions pages are live lists, not a full visual match of every panel in the design HTML. AI settings on the settings screen are still T-100.
- The M5 browser journey (play a SCORM package and see the matrix update) was not run in Playwright.

## Tests

Passed for the files touched in this session: API and web typecheck, ESLint on those files, the rule-pack golden tests, the compliance history and runner specs (including isolation for the new tables), the readiness rollup, the actions and settings screen renders, and the access tests.

Not run: the full monorepo suite, axe in a browser, or a signed-in click-through. The new pages need a session. The API specs did exercise the nightly run, closing an action, the overdue query and the readiness rollup against PostgreSQL.

## Where to pick up

**T-066.** Reg 44 visits: the manager logs the visit and report, and recommendations become actions. Decision 12’s default applies: no independent-visitor sign-in in the MVP. Do not weaken RLS or invent a visitor role.
