# Prompts for Cursor

Paste these into Cursor's agent chat, in order. The rules in `.cursor/rules` and `AGENTS.md` load on their own, so the prompts stay short. Review and commit after each ticket before moving on.

## 0. First message in a new workspace

```
Read AGENTS.md, plan/BUILD-PLAN.md, plan/OPEN-DECISIONS.md, design/SCREENS.md and docs/07, 08, 12 and 13.
Do not write code yet. Reply with:
1. The stack and repo layout you will use, in five lines.
2. The ten rules from AGENTS.md in your own words.
3. Anything in the docs that contradicts something else, with file and section.
4. The questions you need answered before ticket T-001.
```

## 1. Start a milestone

```
We are starting milestone M<n> from plan/BUILD-PLAN.md.
Read the docs listed against its tickets. List the tickets in the order you will do them, the tables, endpoints and components each one adds, and the tests that prove the milestone's "done when" line. Wait for my go-ahead.
```

## 2. Build a back-end ticket

```
Do ticket T-<id> from plan/BUILD-PLAN.md. Requirements: <FR IDs>.
Read the listed docs first. Include in the same change: migrations with RLS policies, service and controller, OpenAPI update, audit events, unit tests, and isolation tests for every new table and endpoint.
Run the tests and show me the results. Finish with: what you built, any DECISION-<n> defaults you relied on, and anything you could not verify.
```

## 3. Build a screen

```
Do ticket T-<id>: build <ID> <Screen name> at route <route>.
Reference: design/screens/<File>.html (open it), its row in design/SCREENS.md, and docs/27-design-spec.md.
Use the existing shared components and tokens only. Match the layout, wording and states. Do not copy class names or inline styles from the reference, and do not hard-code the sample data: load from the API with loading, empty, error and offline states.
Add a Playwright test for the main path and an axe check. Then list every difference between your page and the reference.
```

Attach `design/screenshots/<File>.jpg` to the message so the agent can compare visually.

## 4. Check a screen against the design

```
Compare the running page at <route> with design/screens/<File>.html and the attached screenshot.
List differences in layout, spacing, type, colour, wording and states as a table: element, reference, current, fix. Then fix them using tokens only.
```

## 5. Add a compliance rule

```
Add rule <rule_code> to packages/rules for <regulation or criterion> (docs/05).
It must be a pure function over typed inputs and return status, explanation, regulation reference and evidence record IDs.
Write golden-fixture tests for green, amber and red and for missing data. Bump the rule pack version and add a release note line.
```

## 6. Add or change an AI feature

```
Do ticket T-<id>. Read docs/11-ai-design.md and docs/21-ai-impact-assessment.md first.
The output must be a draft AIOutput with a decision log. Use the stub provider in tests. Every sentence must pass the citation check or be removed.
Add evaluation cases and run the evaluation set. Report citation coverage and any failures.
```

## 7. Review before merging

```
Review the diff on this branch as a security reviewer for a system that holds children's records.
Check: any query outside the tenant transaction wrapper; any table without RLS and an isolation test; any UPDATE or DELETE on signed records or audit events; child data in logs, errors, URLs or analytics; secrets; calls to services outside the UK; AI output that could be saved without approval; MCP tools that write.
List findings with file and line, most serious first. Do not fix anything yet.
```

## 8. End of a milestone

```
Check milestone M<n> against its "done when" line in plan/BUILD-PLAN.md.
Run the full test suite, the isolation suite, axe and the Playwright journeys. Report pass or fail for each, the coverage figures, open DECISION-<n> tags in the code, and anything still to do. Update plan/BACKLOG.csv statuses.
```
