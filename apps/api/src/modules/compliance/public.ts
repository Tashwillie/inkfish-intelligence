/** Public surface of the compliance module. Other modules import only this file. */

export const COMPLIANCE_MODULE = "compliance" as const;

export {
  extraRegulationPack,
  FRAMEWORK_CODE,
  FRAMEWORK_VERSION,
  qualityStandardPack,
  type QualityStandardSeed,
} from "./framework-pack";

export { seedFrameworkPack, stableId } from "./seed-framework";
export { runNightlyCompliance, runOnSave } from "./runner";
export type { ComplianceRunSummary } from "./runner";
export { COMPLIANCE_QUEUE, complianceJobId, listTenantRunners, nightlyRepeat } from "./nightly";
