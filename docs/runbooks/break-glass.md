# Break-glass

Platform staff do not get a screen for this. There is no standing bypass of row-level security.

## Before you start

1. A named person approves the access. Record their name.
2. Write the reason. It must say which home or tenant, and why the normal role is not enough.
3. Set a time limit of 60 minutes or less.

## Run

```sh
BREAK_GLASS_APPROVED_BY="Named approver" \
BREAK_GLASS_REASON="Why this access is needed for one home." \
BREAK_GLASS_MINUTES=15 \
node apps/api/scripts/break-glass.mjs
```

The script prints a plan and then exits. It does not connect to the database.

## While the window is open

- Use one database transaction.
- Set `app.tenant_id`, `app.user_id`, `app.role`, `app.home_ids` and `app.authority_id` for that transaction only.
- Write an `audit_event` with actor type `system`, the approver in the request id, and the object you read or wrote.
- Commit, then stop. Do not `ALTER ROLE`. Do not grant `BYPASSRLS`.
- When the expiry time in the plan passes, the access is over even if the session is still open. Close it.

## After

Tell the approver what was read or changed, by identifier only. Do not copy record text into chat, email or the ticket.
