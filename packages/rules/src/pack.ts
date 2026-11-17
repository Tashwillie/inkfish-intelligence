export const RULE_PACK_ID = "sccif-2015";
export const RULE_PACK_VERSION = "0.0.0";

export type ComplianceStatus = "red" | "amber" | "green";

/** Every compliance status carries its rule, the regulation and the records it used. */
export interface RuleOutcome {
  status: ComplianceStatus;
  explanation: string;
  regulationReference: string;
  evidenceRecordIds: readonly string[];
}

export interface RulePack {
  id: string;
  version: string;
  rules: readonly string[];
}

/** Version 0 has no rules. The first pack lands in T-061. */
export function loadRulePack(): RulePack {
  return {
    id: RULE_PACK_ID,
    version: RULE_PACK_VERSION,
    rules: [],
  };
}
