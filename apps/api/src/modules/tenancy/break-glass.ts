// T-103. FR-ACC-2. DECISION-4.
// A logged, time-limited plan. It does not grant BYPASSRLS and it does not change a role permanently.

export class BreakGlassRefused extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BreakGlassRefused";
  }
}

export type BreakGlassPlan = {
  approvedBy: string;
  reason: string;
  minutes: number;
  expiresAt: string;
  statement: string;
};

export function planBreakGlass(
  input: { approvedBy: string; reason: string; minutes: number },
  now = new Date(),
): BreakGlassPlan {
  const approvedBy = input.approvedBy.trim();
  const reason = input.reason.trim();
  if (approvedBy.length < 3) throw new BreakGlassRefused("Name the person who approved this.");
  if (reason.length < 10) throw new BreakGlassRefused("Give a reason of at least 10 characters.");
  if (!Number.isInteger(input.minutes) || input.minutes < 1 || input.minutes > 60) {
    throw new BreakGlassRefused("The time limit must be from 1 to 60 minutes.");
  }
  const expiresAt = new Date(now.getTime() + input.minutes * 60 * 1000).toISOString();
  return {
    approvedBy,
    reason,
    minutes: input.minutes,
    expiresAt,
    statement:
      "Do not ALTER ROLE and do not grant BYPASSRLS. Set the session variables for one transaction, write an audit row, commit, and stop at the expiry time.",
  };
}
