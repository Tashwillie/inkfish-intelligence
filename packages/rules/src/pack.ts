export const RULE_PACK_ID = "sccif-ch-2026-04";
export const RULE_PACK_VERSION = "1.0.0";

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

/** T-061. FR-CMP-1. Active pack for the 2015 Quality Standards and SCCIF April 2026. */
export function loadRulePack(): RulePack {
  return {
    id: RULE_PACK_ID,
    version: RULE_PACK_VERSION,
    rules: [
      "QS1-DAILY-LOG",
      "QS2-VOICE-WEEKLY",
      "QS3-ATTENDANCE",
      "QS4-ENJOYMENT",
      "QS5-MISSED-DOSE",
      "QS6-RELATIONSHIPS",
      "QS7-RETURN-INTERVIEW",
      "QS7-RESTRAINT-DEBRIEF",
      "QS8-REG44",
      "QS8-REG45",
      "QS8-SUPERVISION",
      "QS8-TRAINING",
      "QS9-PLAN-REVIEW",
      "WF-LEVEL3",
      "WF-LEVEL5",
    ],
  };
}
