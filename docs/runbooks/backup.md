# Backup and restore

DECISION-17. Backups stay in eu-west-2, in a separate backup account, with a vault lock. There is no cross-region copy.

## What is in place in Terraform

`infra/terraform` names a `backup` account and keeps the region check on `eu-west-2`. It does not create the vault or run a restore. Those steps need the owner's AWS account.

## Rehearsal, when the account exists

1. Take a note of the latest restorable time in the backup account.
2. Restore into an empty database in eu-west-2, not into production.
3. Sign in as the application role and confirm a tenant can see only its own rows.
4. Confirm the audit table is still append-only.
5. Drop the restored copy.

This rehearsal has not been run. It is blocked on the owner's AWS account.
