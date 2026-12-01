// T-103. FR-ACC-2. DECISION-4.
// Prints a time-limited plan. It does not connect to the database and it does not change roles.

const approvedBy = process.env.BREAK_GLASS_APPROVED_BY ?? "";
const reason = process.env.BREAK_GLASS_REASON ?? "";
const minutes = Number(process.env.BREAK_GLASS_MINUTES ?? "");

if (approvedBy.trim().length < 3 || reason.trim().length < 10 || !Number.isInteger(minutes) || minutes < 1 || minutes > 60) {
  console.error("Refused. Set BREAK_GLASS_APPROVED_BY, BREAK_GLASS_REASON (10+ characters) and BREAK_GLASS_MINUTES (1-60).");
  process.exit(1);
}

const expiresAt = new Date(Date.now() + minutes * 60 * 1000).toISOString();
console.log(
  JSON.stringify(
    {
      approvedBy: approvedBy.trim(),
      reason: reason.trim(),
      minutes,
      expiresAt,
      statement:
        "Do not ALTER ROLE and do not grant BYPASSRLS. Set the session variables for one transaction, write an audit row, commit, and stop at the expiry time.",
    },
    null,
    2,
  ),
);
