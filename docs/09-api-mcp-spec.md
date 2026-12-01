# 09 · API and MCP Server Specification

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sources:** 00a §8, 00b §6, 00c §8
The OpenAPI 3.1 file generated from the NestJS code is the binding contract. This document defines conventions, resources and the MCP tool set.

## Part A · Public REST API

### A1 Conventions

| Item | Rule |
|---|---|
| Base URL | `https://api.<tenant-domain>/v1` ⚠ final domain TBC |
| Versioning | Path (`/v1`); breaking changes only in a new version; 6 months' deprecation notice |
| Auth | OAuth 2.0 client credentials for systems, stored in this service (`POST /v1/oauth/token`). User-delegated authorisation code stays off until WorkOS is confirmed in the UK |
| Scopes | Per data type and action, e.g. `records:read`, `records:write`, `staff:read`, `training:read`, `training:write`, `compliance:read`, `evidence:read` |
| Tenancy | Token bound to one tenant; RLS applies |
| Format | JSON; ISO 8601 UTC timestamps; UUIDs |
| Pagination | Cursor (`?cursor=&limit=`, max 200) |
| Filtering | `?home_id=&child_id=&type=&from=&to=` |
| Idempotency | `Idempotency-Key` header on POST |
| Rate limits | Per tenant and client; `429` with `Retry-After` |
| Errors | RFC 9457 problem+json: `type`, `title`, `status`, `detail`, `instance` |
| Audit | Every call logged with client ID and scopes |

### A2 Resources (MVP)

| Resource | Endpoints | Scope | Notes |
|---|---|---|---|
| Homes | `GET /v1/homes`, `GET /homes`, `GET /homes/{id}`, `GET /homes/{id}/board` | `homes:read` / App session | `GET /v1/homes` is the client-credentials list of id and name, cursor paged. The house board stays on the app session |
| Children | `GET /children`, `GET /children/{id}` | `children:read` | Pseudonymous ID by default; identifiers need `children:identifiers` |
| Records | `GET /records`, `GET /records/{id}`, `POST /records` (creates **draft**), `GET /records/{id}/versions`, `GET /records/{id}/pdf` | `records:read` / `records:write` / App session | PDF export of a care record (FR-REC-10, DECISION-23 pdfkit); `application/pdf` attachment; draft/in-review watermark; audit `read`; signing stays in the app. Web proxy: `GET /exports/records/{id}/pdf` |
| Incidents | `GET /incidents`, `GET /incidents/{id}`, `POST /incidents`, `PUT /incidents/{id}`, `POST .../submit`, `POST .../sign`, `POST .../notifications` | App session (Bearer) | Incident, physical intervention and missing episode care records; Reg 40 notification trail |
| Missing | `GET /missing`, `GET /missing/{id}`, `POST /missing`, `POST .../steps`, `POST .../updates`, `POST .../return`, `PUT .../police-pack`, `POST .../sign` | App session (Bearer) | Live missing-from-care episode protocol and return-home interview |
| Medication | `GET /medication`, `POST /medication` | App session (Bearer) | Digital MAR board and dual-signature administration (feature-flagged; ADR-014 / DECISION-9) |
| Health & education | `GET /health-education`, `GET /health-education/{id}`, `POST /health-education`, `PUT ...`, `POST .../submit`, `POST .../sign` | App session (Bearer) | Health and education care notes |
| Key work | `GET /key-work`, `GET /key-work/{id}`, `POST /key-work`, `PUT ...`, `POST .../submit`, `POST .../sign` | App session (Bearer) | Key work, family time and voice of the child |
| Safeguarding | `GET /safeguarding`, `GET /safeguarding/{id}`, `POST /safeguarding`, `PUT ...`, `POST .../submit`, `POST .../sign`, `POST .../flags`, `POST .../flags/{id}/acknowledge` | App session (Bearer) | Concerns and complaints; named-person flags (FR-REC-9) |
| My shift | `GET /shift` | App session (Bearer) | RSW / shift lead board for the current day |
| Handover | `GET /handover`, `GET /handover/{id}`, `POST /handover`, `PUT ...`, `POST .../submit`, `POST .../sign` | App session (Bearer) | Shift handover and sign-off (FR-REC-7) |
| Tasks | `GET /tasks`, `POST /tasks`, `POST /tasks/{id}/complete` | App session (Bearer) | Staff tasks and alerts (DECISION-22) |
| Chronology | `GET /children/{id}/chronology?from=&to=` | `records:read` | |
| Staff | `GET /staff`, `GET /staff/{id}` | `staff:read` / App session | List and profile (FR-WF-1); staff CSV import is via `/imports` (T-044) |
| Supervision | `GET /supervision`, `GET /supervision/{id}`, `POST /supervision`, `PUT /supervision/{id}` | App session | Schedule and encrypted notes (FR-WF-1); notes use DECISION-7 field encryption |
| Rota & leave | `GET /rota`, `POST /rota/shifts`, `POST /rota/import`, `POST /leave`, `POST /leave/{id}/{decision}` | App session | Week board, leave, CSV import (I5: email,home,starts_at,ends_at); no optimisation |
| Courses | `GET /courses`, `POST /courses`, `POST /courses/{id}/packages`, `POST /courses/packages/{id}/launch-url`, `GET /courses/packages/{id}/files/*` | App session (managers); signed query for file delivery | Catalogue and SCORM 1.2/2004 upload with manifest validation (FR-LMS-1 / FR-LMS-3) |
| My learning | `GET /learning`, `POST /learning/attempts`, `GET /learning/attempts/{id}`, `POST /learning/attempts/{id}/cmi` | App session (learners) | Board with due dates, start/resume attempt, CMI commit and bookmark (FR-LMS-2) |
| Assignments | `GET /learning/assignments`, `POST /learning/assignments`, `POST /learning/reminders/run` | App session (managers) | Assign by role, home or person; due date or course refresher interval; in-app task and queued email (FR-LMS-4, DECISION-15) |
| Training | `GET /training/matrix`, `POST /training/completions`, `PUT /training/timescales`, `POST /training/qualifications/{id}/evidence`, `GET /training/qualifications/{id}/evidence` | App session (managers) | Matrix, certificate expiry (amber within 30 days, then red) and external Level 3 / Level 5 qualifications with evidence (FR-LMS-5, FR-LMS-6, FR-WF-2, DECISION-13). Web: `/learning/matrix` |
| Compliance | `GET /compliance/readiness`, `GET /compliance/actions`, `GET /compliance/reg44`, `POST /compliance/reg44`, `POST /compliance/reg44/{id}/recommendations`, `GET /compliance/overdue`, `GET /compliance/thresholds`, `PUT /compliance/thresholds`, `GET /compliance/group` | App session | Reg 44 visits are logged by the manager (DECISION-12). Group overview is the latest red, amber and green per home. |
| Retrieval | Internal `searchSignedRecords` | App session | Signed-record embeddings. Home and child filters run before vector distance (T-071, DECISION-14 stub width 8). |
| Evidence packs | `GET /evidence-packs`, `GET /evidence-packs/{id}`, `POST /evidence-packs`, `POST /evidence-packs/{id}/approve`, `POST /evidence-packs/{id}/share` | App session (managers); `evidence:read` for approved packs | Contents are signed record ids. Share only after approval, and only with one authority (FR-COM-1, FR-COM-2). Web: `/evidence-packs` |
| Agreements | `GET /agreements`, `POST /agreements` | App session | A signature date and a short reference. Commissioners can read their own row and cannot sign it. Web: `/portal/agreements` (FR-COM-4) |
| Commissioner portal | `GET /portal/overview`, `GET /portal/children/{childId}`, `GET /portal/requests`, `POST /portal/requests`, `POST /portal/requests/reply` | App session | Approved shared packs only. The request thread is about a pack, not a placement referral. Views are audited. Web: `/portal`, `/portal/children/{childId}`, `/portal/requests` (FR-COM-2, FR-COM-3) |
| Imports | `GET /imports`, `POST /imports`, `GET /imports/{id}`, `POST /imports/{id}/confirm` | App session | Staff, training, children, historic_records; nothing written until confirm (FR-WF-3 / FR-INT-3) |
| Webhooks | `GET/POST/DELETE /webhooks` | `webhooks:manage` | Tenant Admin. Delivery is the transactional outbox: HMAC of `timestamp.body`, retries with backoff, then failed. Payloads are ids (T-091) |

### A3 Webhooks

- Delivered from the transactional outbox; at-least-once; consumers must de-duplicate on `event_id`.
- Headers: `X-Inkfish-Event`, `X-Inkfish-Event-Id`, `X-Inkfish-Timestamp`, `X-Inkfish-Signature` (HMAC-SHA256 of `timestamp.body` with the subscription secret).
- Retries with exponential backoff for 24 hours; then marked failed; replay from delivery log (R2).
- Payloads carry IDs and minimal metadata, not full child records; consumers fetch details via the API with their scopes.

| Event | Fires when |
|---|---|
| `record.signed` | A record is signed |
| `incident.created` | An incident record is submitted |
| `rule.status_changed` | A RAG status changes for a home, child or standard |
| `evidence_pack.approved` | RM approves an evidence pack |
| `staff.training_expiring` | Training expires within the configured window |

## Part B · MCP Server

### B1 Design

| Aspect | Design |
|---|---|
| Spec | MCP specification 2026-07-28 |
| Transport | Streamable HTTP, stateless |
| Endpoint | Tenant URL, e.g. `https://mcp.inkfishintelligence.co.uk` ⚠ domain TBC |
| Auth | Bearer token from the local API client credentials (DECISION-19). The tenant allow-list is empty until a client key is added (DECISION-18). WorkOS stays off until its region is confirmed |
| Identity | The assistant acts as the signed-in user; roles, RLS and placing-authority limits apply exactly as in the app |
| Service layer | Tool handlers call the same core services as the REST API; no separate data store |
| Writes | MVP is read and draft only. Anything that would change a child's record is created as a draft to sign in the app |
| Governance | Tenant can disable MCP, restrict tools and allow-list clients; rate limits; every call audited with user, client and tool |
| Data minimisation | Responses return the minimum needed; links back to the app for full records |
| Cost | Clients bring their own model; no Bedrock cost to us |

### B2 MVP tools

| Tool | Input (summary) | Output | Roles |
|---|---|---|---|
| `get_compliance_status` | `scope` (home/child/standard), `id`, `date?` | RAG with rules, regulation refs and evidence record links | RM, RI |
| `list_actions` | `home_id?`, `status?`, `due_before?` | Actions with owners and due dates | RM, RI |
| `search_records` | `query`, `child_id?`, `type?`, `from?`, `to?` | Matching signed records in scope, as links with short snippets | All staff (scoped) |
| `get_child_chronology` | `child_id`, `from`, `to` | Chronology entries with links | RM, RI; commissioner for own placed children |
| `get_training_status` | `home_id?` or `user_id?` | Matrix, expiries, overdue courses | RM, RI; staff for self |
| `draft_daily_log` | `child_id`, `notes` | Draft log entry with suggested Quality Standard tags; link to review and sign in app | RSW, Shift Lead |
| `draft_reg45_section` | `home_id`, `standard`, `period` | Draft section with citations, saved for RM approval | RM |
| `generate_report` | `type`, `scope`, `from`, `to` | Link to generated PDF (long-running; tasks extension) | RM, RI |

**Resources (read-only):** framework criteria; the home's statement of purpose.
**Prompts:** "Prepare me for an Ofsted visit", "What's overdue this week".

### B3 Security controls specific to MCP

- Record text returned to clients is data; tool descriptions and outputs never include instructions that could steer the client.
- Inputs validated against JSON Schema; free-text inputs length-limited.
- No tool returns identifiers of children outside the user's scope; outputs filtered for names of other children.
- Consent screen names the client and the scopes; tokens short-lived with refresh; revocable by user and Tenant Admin.
- MCP server is in the CREST pen test scope (go-live blocker).

### B4 Roadmap

| Release | Tools |
|---|---|
| R2 | Approve drafts, assign and track courses, rota and leave lookups, group dashboards, commissioner evidence pack requests, inspection-prep pack, all with confirmation steps |
| R3 | Early-warning signals, regional insight, tenant admin tools, public MCP registry listing |

## Open questions

- [ ] Final API and MCP domains
- [ ] SDK publication (TypeScript, Python) in MVP or R2 (00c lists for full system)
- [ ] Rate limit numbers per tier
