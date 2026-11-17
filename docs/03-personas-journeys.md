# 03 · Personas and User Journeys

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Sources:** 00a §3, 00b §3–4, 00c §3

Personas are archetypes for design and testing, not real people. Validate each with Compass House staff during co-design (Phase 1).

## 1. Personas

### P1 · Residential Support Worker (RSW)
- **Context:** Works 8–12 hour shifts with 1–2 children; records on a shared tablet or phone; patchy home Wi-Fi; variable digital confidence.
- **Goals:** Record the shift quickly and correctly; get back to the children; know what happened before they arrived.
- **Frustrations:** Duplicate entry across forms; long free-text boxes; losing work when the connection drops.
- **Needs from us:** Voice Quick Log, offline drafts, enter-once records, clear prompts for the child's voice, in-form hints.
- **MVP success:** A full shift's records completed on a tablet in under 20 minutes.

### P2 · Shift Lead / Senior RSW
- **Goals:** Close the shift cleanly; review incidents before handover.
- **Needs:** Shift sign-off queue, incident review, handover summary.

### P3 · Registered Manager (RM)
- **Context:** Runs 1–2 homes; accountable to Ofsted; laptop-first.
- **Goals:** Know daily where the home stands against every Quality Standard; finish Reg 45 in under 2 hours; supervise and coach staff.
- **Frustrations:** Building evidence by hand; finding problems at inspection, not before.
- **Needs:** Compliance dashboard with reasons, actions with owners, AI drafts with citations, evidence pack approval, training matrix.

### P4 · Responsible Individual (RI)
- **Goals:** Oversight across homes; follow up Reg 44 recommendations; spot trends.
- **Needs:** Cross-home RAG, action tracking, trend views (group oversight in R2).
- **Also:** Care practice adviser to the build (0.2 FTE): validates forms and rules.

### P5 · Reg 44 Independent Visitor
- **Goals:** Monthly visit evidence; submit report.
- **Needs:** Time-boxed read access to the assigned home; report submission. *Listed in PRD roles; not in the MVP role set; confirm whether MVP ships it.*

### P6 · Commissioner / Social Worker (placing authority)
- **Goals:** Assurance about children they placed, without chasing the provider.
- **Needs:** Approved per-child evidence pack; request thread; strict isolation from other authorities' children.

### P7 · Tenant Admin (Inkfish Ops)
- **Needs:** Users, homes, settings, API keys, MCP tool allow-list. No child data by default.

### P8 · Young person (indirect user in MVP)
- **Needs:** Their wishes and feelings recorded in their own words; child-friendly input supported by staff. Direct app in R2.

## 2. Key journeys

### J1 · Record a shift (RSW)
1. Open the PWA on the home tablet; MFA sign-in; see handover summary.
2. Use Quick Log to dictate; AI tidies grammar and suggests Quality Standard tags; RSW confirms tags.
3. Add the child's own words; flag any safeguarding concern (alerts named people).
4. Save; offline drafts sync on reconnect.
5. Submit for sign-off. Signed records become immutable.

**Pain points to test:** dictation accuracy with background noise; tag suggestions being accepted without thought.

### J2 · One incident, end to end (from the pitch deck)
1. RSW logs the incident by voice; Quick Log creates a tagged incident record.
2. Daily log, chronology and child profile update at once.
3. Rules engine spots a rising restraint count; the home turns amber.
4. RM gets an action with owner, due date and a coaching prompt for supervision.
5. LMS assigns a refresher course to the staff involved, with RM approval.
6. The approved summary is added to the child's evidence pack for the placing council.

### J3 · Daily compliance review (RM)
1. Open dashboard: RAG per home, child and standard.
2. Drill into an amber item: see the rule, regulation reference and source records.
3. Assign an action; close it with evidence; status recalculates.

### J4 · Reg 45 review (RM)
1. Generate Reg 45 first draft structured by Quality Standard.
2. Review each cited line; edit or reject; edits captured for evaluation.
3. Approve; export PDF. Target under 2 hours.

### J5 · Evidence pack for a commissioner
1. Commissioner sends a request in the portal.
2. RM assembles or refreshes the per-child pack; approves.
3. Commissioner views; every view audited. Target under 1 working day.

### J6 · Training (RSW + RM)
1. RM assigns the mandatory set by role.
2. RSW plays a SCORM course on the tablet; closes mid-way; resumes later.
3. Completion writes to the training matrix and issues a certificate; expiry turns compliance amber, then red.

### J7 · Work from an AI assistant (RM via MCP)
1. RM connects Claude (or another MCP client) with OAuth 2.1 and MFA.
2. Asks "what's overdue this week"; the assistant calls `list_actions` with the RM's own permissions.
3. Asks for a Reg 45 section draft; it is saved as a draft for approval in the app. Nothing changes a child's record directly.

## 3. Design implications

- Tablet-first, 10-inch, touch targets at least 44 px, plain language (WCAG 2.2 AA).
- The child's voice is a required prompt, not optional free text.
- Every AI output is visibly a draft, with citations one tap away.
- Commissioner UI shows only what was approved, and says so.

## Open questions

- [ ] Ship the Reg 44 Independent Visitor role in MVP or R2?
- [ ] Shared tablets vs personal devices: affects sign-in, session timeout and offline storage encryption
- [ ] Recruit 3–5 RSWs and the RM for co-design sessions in November
