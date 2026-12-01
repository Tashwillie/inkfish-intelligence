// FR-ACC-1. The API check. Row-level security is the database check.
// Call this before a service reads or writes a home, a care record, an
// evidence pack, an authority or configuration.

import { decideAccess, type AccessActor, type AccessTarget } from "@inkfish/shared";

export class AccessDeniedError extends Error {
  constructor() {
    super("Access denied.");
    this.name = "AccessDeniedError";
  }
}

export function assertAccess(actor: AccessActor, target: AccessTarget): void {
  if (decideAccess(actor, target) !== "allow") {
    throw new AccessDeniedError();
  }
}
