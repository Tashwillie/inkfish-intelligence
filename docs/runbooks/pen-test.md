# Pen test preparation

The threat model is `docs/20-threat-model.md`. The controls already in the build that a test should try to break:

- Row-level security on every tenant table, including a commissioner seeing only an approved shared pack.
- Signed records cannot be updated or deleted.
- AI output is a draft until a named person decides, and uncited sentences are dropped.
- API and MCP credentials are local. MCP is off until a client is on the allow-list.
- Webhook bodies are ids, signed with HMAC.
- Audit rows are append-only and do not store record text.
- Break-glass does not grant a permanent bypass.

## Still needs the owner

Commission a CREST-style test and a retest after fixes. That test has not been booked. It is blocked on the owner commissioning it.
