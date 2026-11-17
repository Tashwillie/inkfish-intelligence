# 22 · Accessibility Statement and Conformance Plan

**Status:** Draft v0.1 · **Date:** 30 October 2026 · **Target:** WCAG 2.2 Level AA
Part A is the public statement template (published at go-live once audited). Part B is the internal plan to get there.

## Part A · Accessibility statement (template)

**Inkfish Intelligence accessibility statement**

This statement applies to the Inkfish Intelligence staff app, commissioner portal and learning area at [URL].

We want as many people as possible to be able to use this service. You should be able to:
- change colours, contrast levels and fonts using browser or device settings
- zoom in up to 400% without the text spilling off the screen
- navigate using a keyboard or switch access
- use a screen reader (VoiceOver, TalkBack, NVDA, JAWS)
- dictate records using voice input

We have also made the text as simple as possible to understand.

### How accessible this service is
[Completed after audit.] We know some parts are not fully accessible:
- Third-party SCORM courses may not meet WCAG 2.2 AA. We ask course suppliers for conformance information and offer alternatives on request.
- [Other known issues from audit]

### Feedback and contact
If you need information in a different format or find a problem, contact [email/phone]. We aim to reply within [5] working days.

### Technical information
Inkfish Intelligence is committed to making its service accessible. This service is [fully / partially] compliant with WCAG 2.2 AA due to the issues listed above.

### How we tested
Last tested [date] by [internal team / external auditor] using automated checks and manual testing with assistive technologies.

This statement was prepared on [date] and last reviewed on [date].

---

## Part B · Conformance plan

### B1 Why it matters here
- Staff have a wide range of digital confidence; some have dyslexia or visual impairments; records are written mid-shift on tablets.
- Public sector buyers (councils) expect WCAG 2.2 AA and an accessibility statement.
- Young person features (R2) must be usable by children with additional needs.

### B2 Design requirements
| Area | Requirement |
|---|---|
| Touch targets | At least 44 × 44 px (exceeds WCAG 2.2's 24 px minimum) |
| Contrast | 4.5:1 text, 3:1 large text and UI components; status never by colour alone (RAG also uses labels and icons) |
| Language | Plain English; reading age guidance for staff UI; child-friendly copy for young people |
| Forms | Visible labels; clear error messages linked to fields; no time limits on record entry; autosave |
| Keyboard | All functions keyboard operable; visible focus; logical order; skip links |
| Screen readers | Semantic HTML; ARIA only where needed; live regions for sync status and AI drafts |
| Dictation | Voice input as an alternative to typing (Quick Log) |
| Motion | Respect reduced-motion settings |
| Zoom/reflow | Works at 320 px width and 400% zoom |
| Dragging | Any drag action has a single-pointer alternative (WCAG 2.2 2.5.7) |
| Authentication | Accessible MFA; no cognitive function tests (WCAG 2.2 3.3.8) |
| Consistent help | Help link in the same place on every page (3.2.6) |
| AI drafts | Clearly announced as drafts; citations reachable by keyboard and screen reader |

### B3 Testing
- **CI:** axe-core on every PR for key pages; build fails on serious/critical issues.
- **Manual:** keyboard-only and screen reader passes (VoiceOver on iPad, NVDA on Windows) for journeys J1–J7 each release.
- **Users:** include staff with access needs in co-design and UAT.
- **External audit:** before first external tenant (R2) ⚠ budget not yet in Cost Plan.

### B4 SCORM content
- Require suppliers to state WCAG conformance; prefer accessible courses for the mandatory set.
- Player controls (resume, exit, full screen) are accessible even if content is not.

## Open questions

- [ ] Budget and timing for an external accessibility audit
- [ ] Accessibility conformance of the starter SCORM course library
