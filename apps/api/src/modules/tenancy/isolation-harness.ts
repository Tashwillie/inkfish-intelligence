/** A table name from the catalogue, never from a request. */
const identifierPattern = /^[a-z_][a-z0-9_]*$/;

export function quoteIdentifier(name: string): string {
  if (!identifierPattern.test(name)) {
    throw new Error("Table name is not a safe identifier.");
  }
  return `"${name}"`;
}

/** Names present in the database that the harness does not yet probe. */
export function missingCoverage(discovered: readonly string[], covered: readonly string[]): string[] {
  const known = new Set(covered);
  return discovered.filter((name) => !known.has(name)).sort();
}
