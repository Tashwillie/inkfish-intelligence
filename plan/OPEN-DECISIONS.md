# Open decisions

Things the documents leave open that affect the build. Each has a default so work is not blocked. Code that relies on a default is tagged `// DECISION-<n>` so it is easy to find if the decision goes the other way.

The defaults are proposals, not agreed decisions. Confirm or change each one and record it in `docs/12-adrs.md`.

## Before you start (affects M1 and M2)

| #   | Decision                                                                                                      | Default used                                                                                                                               | Who decides  | Source    |
| --- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | --------- |
| 1   | ORM and migrations: Prisma, TypeORM or Drizzle                                                                | Prisma, with RLS policies written as SQL inside migrations and a transaction wrapper that sets the session variables                       | Tech lead    | doc 13 §6 |
| 2   | Repo layout. Doc 13 lists four repos (platform, AI, infra, docs)                                              | One repo for now, so Cursor sees everything: `apps/web`, `apps/api`, `packages/*`, `services/ai`, `infra/`, `docs/`. Split later if needed | Tech lead    | doc 13 §1 |
| 3   | Sign-in page: WorkOS hosted AuthKit page, or the custom page in P9                                            | Custom P9 page as the entry point, handing off to WorkOS for credentials and MFA                                                           | Tech lead    | ADR-007   |
| 4   | Platform owner console (M1 to M8 boards) in the MVP? Doc 27 v0.2 said MVP; 00b says single-tenant admin only  | R2. MVP sets up the tenant with seed scripts and a runbook, and break-glass is a logged script (ticket T-103)                              | Product lead | 00b §2    |
| 5   | Typeface. Designs use the Helvetica Neue stack, which falls back to Arial on most Windows and Android devices | Keep the system stack as designed; no web font                                                                                             | Brand owner  | doc 27    |
| 6   | Start date and phase dates. Doc 06 assumed 2 November 2026                                                    | Re-baseline when the team starts                                                                                                           | Product lead | doc 06    |

## Before the ticket that needs it

| #   | Decision                                                                                                 | Default used                                                                                                                                    | Needed by    | Source             |
| --- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------ |
| 7   | Column encryption approach for child identifiers and searchable fields                                   | Application-level envelope encryption with per-tenant keys and a blind index for exact match                                                    | T-020        | ADR-006 (proposed) |
| 8   | Shared-tablet session model and encryption of offline drafts                                             | Each person signs in as themselves; short idle lock; drafts encrypted on the device. Needs a security review before build                       | T-026        | doc 07, doc 04     |
| 9   | Digital MAR without barcode or NFC. Needs clinical risk review and RI sign-off                           | Build behind a feature flag, off in production until signed off                                                                                 | T-029        | ADR-014 (proposed) |
| 10  | JSON Schemas for each record type, to be co-designed with the RI                                         | Draft from the fields shown in the screens, then review with the RI before Gate 2                                                               | T-021        | doc 08             |
| 21  | House-level handover while `care_record.child_id` is required                                            | Anchor the row on the first current child in the home; body stays house-level. Revisit when house records are modelled                          | T-032        | doc 08             |
| 22  | Task table before full workforce schema (T-040)                                                          | Ship a minimal `staff_task` now for U3; T-040 expands StaffMember, Shift and LeaveRequest                                                       | T-032        | doc 08 §6          |
| 23  | PDF engine for record export (FR-REC-10)                                                                 | Server-side pdfkit in the API (no headless browser, no non-UK CDN). Reports UI remains T-077                                                    | T-033        | doc 04 F1          |
| 24  | Quick Log voice tidy before AI service (FR-REC-5)                                                        | Browser Web Speech API (en-GB) plus local light tidy and keyword Quality Standard hints; staff always confirm. Bedrock tidy arrives with T-070+ | T-034        | doc 11             |
| 11  | DBS: store the certificate number, or only issue date and update-service status                          | Issue date and update-service status only (no `dbs_number_ref`)                                                                                 | T-040        | doc 08             |
| 25  | StaffMember multi-home modelling                                                                         | `home_ids uuid[]` with RLS via `unnest` + `inkfish_home_in_scope`; RoleAssignment stays the auth source of truth                                | T-040        | doc 08 §6          |
| 12  | Reg 44 independent visitor sign-in role in the MVP?                                                      | R2. MVP lets the manager log visits and reports and tracks recommendations as actions                                                           | T-066        | doc 04, FR-ACC-4   |
| 13  | Level 3 and Level 5 qualification timescales: check against current regulations                          | Level 3 within 2 years and Level 5 within 3 years (from 00b), held as editable framework data and marked unverified                             | T-054        | doc 04             |
| 14  | Claude Sonnet 4.6 and an embedding model available in-region in eu-west-2, with zero retention confirmed | Build against the gateway with the stub provider; switch on Bedrock when confirmed                                                              | T-070, T-071 | doc 07, doc 11     |
| 15  | Email and SMS provider with UK processing                                                                | Amazon SES in eu-west-2 for email; SMS provider not chosen                                                                                      | T-094        | doc 10 I8          |
| 16  | In-app referral pipeline (board G4)                                                                      | R2. MVP referrals arrive through Zoho CRM and Make.com                                                                                          | M9           | doc 10 I4          |
| 17  | Backup residency: AWS has one UK region                                                                  | In-region, cross-account, vault-locked backups; no cross-region copy                                                                            | T-112        | ADR-008 (proposed) |
| 18  | Approved MCP client policy                                                                               | Tenant allow-list, empty by default                                                                                                             | T-092        | docs README        |

## Check for UK residency

`AGENTS.md` rule 7 says UK only. Two services named in the architecture need their data location confirmed before they receive anything from production:

| #   | Service                 | Question                                                                                                                              |
| --- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 19  | WorkOS (identity)       | Where is user data held? Add to the sub-processor list (ADR-007 already asks for this)                                                |
| 20  | Sentry (error tracking) | Sentry offers US and EU hosting, not UK. Either accept and record it in the DPIA with request bodies scrubbed, or use CloudWatch only |

## Defaults applied in this build

The defaults below were already the documented proposal. They are now in the code, tagged `// DECISION-<n>`, and still need an ADR if the owner confirms them.

| #   | Ticket | What was applied                                                                                                                                                                                                           | Why                                                                                                                                                                                                                     |
| --- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 13  | T-054  | Level 3 within 24 months of the care-role start date and Level 5 within 36 months, stored in `qualification_timescale` with `verified = false`. A manager can change the months. The API cannot mark a timescale verified. | This is the default in this file, taken from `docs/00b-mvp-specification.md`. Regulations 32 and 28 are still marked unverified in `docs/05-regulatory-requirements-map.md`, so the rows stay flagged for legal review. |
| 12  | T-066  | No independent-visitor sign-in. The manager logs the visit, the report and recommendations. Each recommendation creates a `compliance_action` with source `reg44`. | This is the default in this file. A visitor account would be a new role and a new access path, which is R2 (FR-ACC-4). |
| 14  | T-070  | The AI service drafts through the stub provider. Bedrock is rejected unless the region is eu-west-2, and it is still not called. | In-region Claude and zero-retention are not confirmed. The default is to build against the stub and switch on Bedrock only after that confirmation. |
| 19  | T-090  | Public API clients use local client credentials and bearer tokens stored in this database. WorkOS is not called. | WorkOS residency is still an open check. User-delegated OAuth stays off until that is confirmed. |
| 18  | T-092  | MCP calls are refused unless the client key is on the tenant allow-list. A new tenant has an empty list. | This is the default in this file. An empty list means MCP is off until the tenant opts in. |
| 15  | T-094  | Email is queued for Amazon SES in eu-west-2 and is not sent until credentials exist. SMS is not sent. | SES is the documented email default. No SMS provider has been chosen, so the code refuses to send one. |

## Not build decisions, but they block go-live

From `docs/README.md`: the Compass House first-placement date, the licence between Inkfish Intelligence and Inkfish Care, the first placing authority for a data sharing agreement, legal review of lawful bases and retention periods, and appointing an Information Security Officer and DPO. Regulation numbers in doc 05 and retention periods in doc 19 are marked unverified.
