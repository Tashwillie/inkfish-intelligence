# Overnight report

Branch: `overnight-build` only. Nothing was merged and no pull request was opened.

The backlog from T-054 through T-121 is either done or blocked on an owner decision. There are no tickets left in "To do".

## Done

| Ticket | Commit | What landed |
|---|---|---|
| T-054 | `4c32acf` | Training matrix, certificates, Level 3/5 timescales |
| T-060 | `451064f` | Compliance history tables |
| T-061 | `2e85d23` | Rule pack 1.0.0 |
| T-062 | `a6ac335` | Nightly and on-save rule runner |
| T-063 | `397e8f5` | Thresholds and overdue list |
| T-064 | `9f1317b` | Ofsted readiness |
| T-065 | `863873c` | Actions list |
| T-066 | `6ae3885` | Reg 44 visits logged by the manager |
| T-067 | `55817e5` | House dashboard and group overview |
| T-070 | `282d1d8` | Versioned prompts and stub drafts |
| T-071 | `9211700` | Signed-record search, scope before similarity |
| T-072 | `c074e77` | Citation, entity, other-child and language checks |
| T-073 | `890400a` | Drafts stay drafts until a named person decides |
| T-074 | `e2d1b52` | Quick Log tidy must be confirmed |
| T-075 | `8089a16` | Shift, daily and weekly summary drafts |
| T-076 | `d998eaa` | Reg 45 draft by Quality Standard. Access copy in `87cad56` |
| T-077 | `e186055` | Readiness PDF of counts only |
| T-078 | `74a975c` | AI panel follows the page and cites or claims nothing |
| T-079 | `40815cf` | Ask-the-records workspace |
| T-07A | `6c11b72` | Synthetic evaluation set, citation coverage 100% on kept sentences |
| T-080 | `be4c0e2` | Evidence packs and commissioner requests, with isolation |
| T-081 | `3ad3954` | Build, approve and share a pack |
| T-082 | `e07dc97` | Agreement gate. A commissioner cannot sign it |
| T-083 | `f61ad14` | Commissioner overview and approved packs |
| T-084 | `e2708d2` | Request and reply on a shared pack. Not a placement referral |
| T-090 | `66888d3` | Local API client credentials, cursors, idempotency, problem+json, rate limit |
| T-091 | `7c63611` | Signed outbox. Approving a pack enqueues an id-only event |
| T-092 | `629dd48` | Eight MCP tools. Empty allow-list means MCP is off |
| T-093 | `5ff112e` | Integrations screen |
| T-094 | `0bee796` | Email queue. SMS refused |
| T-100 | `ca5a843` | AI drafts can be turned off. Bedrock stays off |
| T-101 | `b368622` | Audit log and CSV of identifiers |
| T-102 | `bf6db11` | Not found, offline, maintenance and error pages |
| T-103 | `6076c8d` | Break-glass plan. No permanent bypass |
| T-110 | `a6b7726` | Terraform for dev, staging, production and backup, London only. Not applied |
| T-111 | `237d820` | k6 script with p95 under 500 ms. Not executed |
| T-120 | `d076bd0` | Public pages |
| T-121 | `bc025e7` | Demo form and draft legal hub |

## Defaults applied

| Decision | Where | What the code does |
|---|---|---|
| 12 | T-066 | The manager logs Reg 44 visits. There is no visitor sign-in |
| 13 | T-054 | Level 3 within 24 months, Level 5 within 36 months, `verified = false` |
| 14 | T-070 | Stub AI provider. Bedrock is refused unless the region is eu-west-2, and it is still not called |
| 15 | T-094 | Email is queued for Amazon SES in eu-west-2 and is not sent. SMS is not sent |
| 17 | T-110, T-112 | Backups are described as in-region, cross-account, vault-locked, with no cross-region copy |
| 18 | T-092 | MCP allow-list is empty until the tenant adds a client |
| 19 | T-090, T-092 | API and MCP credentials are stored here. WorkOS is not called |
| 24 | T-074 | Browser tidy, and the person confirms it before it is saved |

## Blocked on the owner

| Ticket | What is already written | What is needed |
|---|---|---|
| T-112 | `docs/runbooks/backup.md` | The owner's AWS account in eu-west-2, so a restore can be rehearsed into an empty database. The rehearsal has not been run |
| T-113 | `docs/runbooks/accessibility.md`. Axe already runs on the shell and states pages | The shift tablets, and a person to run a screen reader and check contrast on the glass |
| T-114 | `docs/runbooks/pen-test.md` | The owner to commission the external test and the retest |
| T-115 | `docs/uat/compass-house.md` | A session with Compass House staff, using synthetic data only. The scripts have not been run |

## Still needs the owner, without blocking the tickets above

- SMS provider. Decision 15 leaves SMS unsent until one is chosen. The provider must process in the UK.
- WorkOS region. User-delegated sign-in for API clients stays off until that is confirmed (decision 19).
- Zoho. The demo form does nothing unless `ZOHO_WEBHOOK_URL` is an https address the owner has approved. Enquiries are not stored.
- SES credentials in eu-west-2. The email queue is not delivered until those exist.
- A real model in eu-west-2 with zero retention, and the owner's sign-off, before Bedrock is turned on. The evaluation set is synthetic and does not replace that sign-off.
- Legal review of the legal hub, retention periods and the Level 3/5 timescales. The pages and the timescales say they are not signed off.
- k6 is not installed in this environment, so the 500 ms threshold has not been measured.
- Terraform has not been applied.

## Tests

Each ticket was typechecked and covered by the tests next to the change before it was committed. Isolation was re-run after every new table: evidence packs, requests, API clients, outbox, MCP allow-list and the email queue. The Python evaluation set passed. k6 was not run.

## Where things stand

There is no next ticket in the backlog. The next work is an owner decision on one of the four blocked tickets, or supplying the UK endpoints for SES, Zoho and WorkOS.
